package dev.codingschool.core;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.PlotReset;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.core.command.PlotCommand;
import dev.codingschool.core.plots.PlotGrid;
import dev.codingschool.core.plots.PlotInvites;
import dev.codingschool.core.plots.PlotRegistry;
import dev.codingschool.core.plots.YamlPlotStore;
import dev.codingschool.core.world.FawePlotReset;
import dev.codingschool.core.world.PlotChunkGenerator;

import java.io.File;
import java.time.Clock;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.bukkit.World;
import org.bukkit.WorldCreator;
import org.bukkit.command.PluginCommand;
import org.bukkit.generator.ChunkGenerator;
import org.bukkit.plugin.ServicePriority;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * Core: the base of the school's world. It owns the plot grid and who has which plot, creates the
 * plots world, offers {@code /plot}, and its jar carries the shared api that McIde and Classroom load
 * their interfaces from. The registry is saved to {@code plugins/Core/plots.yml}. With
 * FastAsyncWorldEdit on the server it also offers {@link PlotReset}, which pastes
 * {@code plugins/Core/schematics/default.schem}.
 *
 * <p>Not final: MockBukkit loads the plugin in tests through a subclass.
 */
public class CorePlugin extends JavaPlugin {

    /** The name FastAsyncWorldEdit registers under. */
    static final String FAWE = "FastAsyncWorldEdit";
    /** Resets running at once; more wait for a free thread. */
    private static final int RESET_THREADS = 2;

    private PlotRegistry plots;
    private PlotReset reset;
    private ExecutorService resets;

    @Override
    public void onEnable() {
        plots = new PlotRegistry(new YamlPlotStore(new File(getDataFolder(), "plots.yml"), getLogger()));
        getServer().getServicesManager().register(Plots.class, plots, this, ServicePriority.Normal);
        // Created empty on the first start, loaded from disk afterwards; the main world is not touched
        World world = new WorldCreator(PlotGrid.WORLD).generator(new PlotChunkGenerator()).createWorld();
        if (world != null) {
            world.setSpawnLocation(PlotGrid.SPAWN_X, PlotGrid.SPAWN_Y, PlotGrid.SPAWN_Z);
        }
        registerReset();
        PluginCommand command = getCommand("plot");
        if (command != null) {
            // McIde offers the shared audit log and starts after Core, so it is looked up on use
            PlotCommand executor = new PlotCommand(getServer(), plots, new PlotInvites(Clock.systemUTC()),
                    () -> getServer().getServicesManager().load(AuditLog.class), Clock.systemUTC());
            command.setExecutor(executor);
            command.setTabCompleter(executor);
        }
    }

    /** Offers plot reset if FastAsyncWorldEdit is here; FAWE's classes are not touched otherwise. */
    private void registerReset() {
        if (!getServer().getPluginManager().isPluginEnabled(FAWE)) {
            getLogger().warning(FAWE + " is not on the server: plots cannot be reset");
            return;
        }
        resets = Executors.newFixedThreadPool(RESET_THREADS, task -> {
            Thread thread = new Thread(task, "Core plot reset");
            thread.setDaemon(true);
            return thread;
        });
        reset = new FawePlotReset(new File(getDataFolder(), "schematics/default.schem"), resets, getLogger());
        getServer().getServicesManager().register(PlotReset.class, reset, this, ServicePriority.Normal);
    }

    /** The plot registry; null while the plugin is disabled. */
    public PlotRegistry plots() {
        return plots;
    }

    @Override
    public void onDisable() {
        if (reset != null) {
            getServer().getServicesManager().unregister(PlotReset.class, reset);
            reset = null;
        }
        if (resets != null) {
            resets.shutdown();
            resets = null;
        }
        if (plots != null) {
            getServer().getServicesManager().unregister(Plots.class, plots);
            plots = null;
        }
    }

    @Override
    public ChunkGenerator getDefaultWorldGenerator(String worldName, String id) {
        return PlotGrid.WORLD.equals(worldName) ? new PlotChunkGenerator() : null;
    }
}
