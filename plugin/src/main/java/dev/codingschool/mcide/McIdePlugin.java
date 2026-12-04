package dev.codingschool.mcide;

import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.inspect.InspectCommand;
import dev.codingschool.mcide.inspect.InspectorListener;
import dev.codingschool.mcide.inspect.InspectorSettings;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.server.ApiServer;
import dev.codingschool.mcide.server.RequestHandler;
import dev.codingschool.mcide.tasks.TaskScheduler;
import dev.codingschool.mcide.workspace.PlayerWorkspaces;
import dev.codingschool.mcide.workspace.Workspaces;
import java.net.InetSocketAddress;
import org.bukkit.NamespacedKey;
import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * McIde: runs the commands of the students' code from coding_school_api in the world.
 *
 * <p>The API connects over WebSocket ({@link ApiServer}); each request becomes a task in its
 * student's queue ({@link TaskScheduler}), and the queues are served round robin every tick.
 * The block inspector shows players the ids and coordinates of blocks for their code.
 *
 * <p>Not final: MockBukkit loads the plugin in tests through a subclass.
 */
public class McIdePlugin extends JavaPlugin {
    private ApiServer server;
    private TaskScheduler scheduler;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        // Needs neither the API nor the token, so it works even if the WebSocket server does not start
        startInspector();

        McIdeConfig config;
        try {
            config = McIdeConfig.load(getConfig());
        } catch (IllegalArgumentException e) {
            getLogger().severe("Bad config: " + e.getMessage() + ". McIde not started.");
            return;
        }
        if (config.token().isBlank()) {
            getLogger().severe("No API token: set PLUGIN_TOKEN or 'token' in config.yml. McIde not started.");
            return;
        }

        scheduler = new TaskScheduler(config.maxQueueSize(), config.maxBlocksPerTick(),
                config.blocksPerTurn(), getLogger());
        getServer().getScheduler().runTaskTimer(this, scheduler::tick, 1L, 1L);

        RequestHandler handler = new RequestHandler(config.token(), ActionRegistry.defaults(config),
                scheduler, Workspaces.wholeWorld(), getLogger());
        server = new ApiServer(new InetSocketAddress(config.host(), config.port()), handler, getLogger());
        server.start();
    }

    private void startInspector() {
        InspectorSettings settings = new InspectorSettings(new NamespacedKey(this, "inspector_off"));
        getServer().getPluginManager().registerEvents(
                new InspectorListener(settings, PlayerWorkspaces.wholeWorld(), System::currentTimeMillis), this);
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
    }
}
