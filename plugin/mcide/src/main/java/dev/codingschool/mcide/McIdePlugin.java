package dev.codingschool.mcide;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.audit.JsonLinesAuditLog;
import dev.codingschool.api.blocks.BlockOwners;
import dev.codingschool.api.plots.PlotReset;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.actions.plot.PlotResetAction;
import dev.codingschool.mcide.actions.server.BukkitWhitelist;
import dev.codingschool.mcide.actions.world.entities.CommandedWalkListener;
import dev.codingschool.mcide.actions.world.entities.PaperNavigator;
import dev.codingschool.mcide.config.Env;
import dev.codingschool.mcide.config.McIdeConfig;
import dev.codingschool.mcide.inspect.InspectCommand;
import dev.codingschool.mcide.inspect.InspectorListener;
import dev.codingschool.mcide.inspect.InspectorSettings;
import dev.codingschool.mcide.marks.BlockMarks;
import dev.codingschool.mcide.marks.BlockMarksListener;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.server.ApiServer;
import dev.codingschool.mcide.server.PlayerEvents;
import dev.codingschool.mcide.server.PlayerJoins;
import dev.codingschool.mcide.server.RequestHandler;
import dev.codingschool.mcide.tasks.TaskScheduler;
import dev.codingschool.mcide.workspace.PlayerWorkspaces;
import dev.codingschool.mcide.workspace.Workspaces;
import java.net.InetSocketAddress;
import java.time.Clock;
import java.util.List;
import org.bukkit.NamespacedKey;
import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.ServicePriority;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * McIde: runs the commands of the students' code from coding_school_api in the world.
 *
 * <p>The API connects over WebSocket ({@link ApiServer}); each request becomes a task in its
 * student's queue ({@link TaskScheduler}), and the queues are served round robin every tick.
 * The block inspector shows players the ids and coordinates of blocks for their code. McIde marks
 * the blocks code places as its player's and keeps the audit log of all the school's plugins; it
 * offers both to other plugins (Classroom) as services of the shared api.
 *
 * McIde also tells the API who joins the server.
 *
 * <p>The workspace of the code is the student's plot (the {@code Plots} service from Core).
 *
 * <p>Not final: MockBukkit loads the plugin in tests through a subclass.
 */
public class McIdePlugin extends JavaPlugin {
    /** How often the changed block marks are written into the chunks' data: every 5 minutes. */
    private static final long MARKS_SAVE_TICKS = 5 * 60 * 20L;

    private ApiServer server;
    private TaskScheduler scheduler;
    private JsonLinesAuditLog audit;
    private BlockMarks marks;
    private Plots plots;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        plots = getServer().getServicesManager().load(Plots.class);
        if (plots == null) {
            getLogger().warning("No Plots service from Core: code and the inspector work in the whole world");
        }
        // The audit log of all the school's plugins: others take it from the ServicesManager
        audit = new JsonLinesAuditLog(getDataFolder().toPath().resolve("audit.log"), getLogger());
        getServer().getServicesManager().register(AuditLog.class, audit, this, ServicePriority.Normal);
        // Need neither the API nor the token, so they work even if the WebSocket server does not start
        startBlockMarks();
        startInspector(plots == null ? PlayerWorkspaces.wholeWorld()
                : PlayerWorkspaces.of(plots, getServer()::getPlayer));
        // The mobs the students sent walking keep to their walk instead of their own AI
        getServer().getPluginManager().registerEvents(new CommandedWalkListener(new PaperNavigator()), this);

        McIdeConfig config;
        try {
            config = McIdeConfig.load(getConfig(), Env.system());
        } catch (IllegalArgumentException e) {
            getLogger().severe("Bad config: " + e.getMessage() + ". McIde not started.");
            return;
        }
        if (config.server().token().isBlank()) {
            getLogger().severe("No API token: set PLUGIN_TOKEN or 'token' in config.yml. McIde not started.");
            return;
        }

        scheduler = new TaskScheduler(config.queue().maxQueueSize(), config.queue().maxBlocksPerTick(),
                config.queue().blocksPerTurn(), getLogger());
        getServer().getScheduler().runTaskTimer(this, scheduler::tick, 1L, 1L);

        PlayerJoins joins = new PlayerJoins(this, () -> server == null ? List.of() : server.authenticatedSessions());
        getServer().getPluginManager().registerEvents(joins, this);

        // On the plot of a union under their feet a student's code works there (/plot union in Core)
        Workspaces workspaces = plots == null ? Workspaces.wholeWorld() : Workspaces.of(plots, getServer()::getPlayerExact);
        // Core offers the reset only with FastAsyncWorldEdit on the server; looked up on each reset
        PlotResetAction plotReset = plots == null ? null : new PlotResetAction(plots,
                () -> getServer().getServicesManager().load(PlotReset.class), scheduler, marks::clearArea,
                audit, Clock.systemUTC(), getLogger());
        RequestHandler handler = new RequestHandler(config.server().token(), ActionRegistry.defaults(config.limits(), plots,
                new BukkitWhitelist(getServer()), audit, Clock.systemUTC(), plotReset),
                scheduler, workspaces, marks, nick -> getServer().getPlayerExact(nick) != null, audit, joins::greet, Clock.systemUTC(), getLogger());
        server = new ApiServer(new InetSocketAddress(config.server().host(), config.server().port()), handler, getLogger());
        if (plots != null) {
            PlayerEvents events = new PlayerEvents(PlayerWorkspaces.of(plots, getServer()::getPlayer),
                    message -> server.authenticatedSessions().forEach(session -> session.send(message)));
            getServer().getPluginManager().registerEvents(events, this);
        }
        server.start();
    }

    /** Who placed which block: other plugins read it as the {@link BlockOwners} service. */
    private void startBlockMarks() {
        marks = BlockMarks.inChunks(getServer(), new NamespacedKey(this, "block_owners"), getLogger());
        getServer().getPluginManager().registerEvents(new BlockMarksListener(marks), this);
        getServer().getScheduler().runTaskTimer(this, marks::saveChanged, MARKS_SAVE_TICKS, MARKS_SAVE_TICKS);
        getServer().getServicesManager().register(BlockOwners.class, marks, this, ServicePriority.Normal);
    }

    private void startInspector(PlayerWorkspaces workspaces) {
        InspectorSettings settings = new InspectorSettings(new NamespacedKey(this, "inspector_off"));
        getServer().getPluginManager().registerEvents(
                new InspectorListener(settings, workspaces, System::currentTimeMillis), this);
        PluginCommand command = getCommand("inspect");
        if (command != null) {
            InspectCommand executor = new InspectCommand(settings);
            command.setExecutor(executor);
            command.setTabCompleter(executor);
        }
    }

    @Override
    public void onDisable() {
        if (server != null) {
            try {
                server.stop(1000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            server = null;
        }
        if (scheduler != null) {
            scheduler.cancelAll(ErrorCode.INTERNAL_ERROR, "Server is shutting down");
            scheduler = null;
        }
        if (marks != null) {
            getServer().getServicesManager().unregister(BlockOwners.class, marks);
            marks.saveAll();
            marks = null;
        }
        if (audit != null) {
            getServer().getServicesManager().unregister(AuditLog.class, audit);
            audit.close();
            audit = null;
        }
    }
}
