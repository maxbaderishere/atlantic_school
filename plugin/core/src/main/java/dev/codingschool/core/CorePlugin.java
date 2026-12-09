package dev.codingschool.core;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.core.command.PlotCommand;
import dev.codingschool.core.plots.PlotGrid;
import dev.codingschool.core.plots.PlotInvites;
import dev.codingschool.core.plots.PlotRegistry;
import dev.codingschool.core.plots.YamlPlotStore;
import dev.codingschool.core.world.PlotChunkGenerator;

import java.io.File;
import java.time.Clock;
import org.bukkit.World;
import org.bukkit.WorldCreator;
import org.bukkit.command.PluginCommand;
import org.bukkit.generator.ChunkGenerator;
import org.bukkit.plugin.ServicePriority;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * Core: the base of the school's world. It owns the plot grid and who has which plot, creates the
 * plots world, offers {@code /plot}, and its jar carries the shared api that McIde and Classroom load
 * their interfaces from. The registry is saved to {@code plugins/Core/plots.yml}.
 *
 * <p>Not final: MockBukkit loads the plugin in tests through a subclass.
 */
public class CorePlugin extends JavaPlugin {

    private PlotRegistry plots;

    @Override
    public void onEnable() {
        plots = new PlotRegistry(new YamlPlotStore(new File(getDataFolder(), "plots.yml"), getLogger()));
        getServer().getServicesManager().register(Plots.class, plots, this, ServicePriority.Normal);
        // Created empty on the first start, loaded from disk afterwards; the main world is not touched
        World world = new WorldCreator(PlotGrid.WORLD).generator(new PlotChunkGenerator()).createWorld();
        if (world != null) {
            world.setSpawnLocation(PlotGrid.SPAWN_X, PlotGrid.SPAWN_Y, PlotGrid.SPAWN_Z);
        }
        PluginCommand command = getCommand("plot");
        if (command != null) {
            // McIde offers the shared audit log and starts after Core, so it is looked up on use
            PlotCommand executor = new PlotCommand(getServer(), plots, new PlotInvites(Clock.systemUTC()),
                    () -> getServer().getServicesManager().load(AuditLog.class), Clock.systemUTC());
            command.setExecutor(executor);
            command.setTabCompleter(executor);
        }
    }

    /** The plot registry; null while the plugin is disabled. */
    public PlotRegistry plots() {
        return plots;
    }

    @Override
    public void onDisable() {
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
