package dev.codingschool.core;

import dev.codingschool.api.plots.Plots;
import dev.codingschool.core.plots.PlotGrid;
import dev.codingschool.core.plots.PlotRegistry;
import dev.codingschool.core.world.PlotChunkGenerator;

import org.bukkit.World;
import org.bukkit.WorldCreator;
import org.bukkit.generator.ChunkGenerator;
import org.bukkit.plugin.ServicePriority;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * Core: the base of the school's world. It owns the plot grid and who has which plot, creates the
 * plots world, and its jar carries the shared api that McIde and Classroom load their interfaces from.
 *
 * <p>Not final: MockBukkit loads the plugin in tests through a subclass.
 */
public class CorePlugin extends JavaPlugin {

    private PlotRegistry plots;

    @Override
    public void onEnable() {
        plots = new PlotRegistry();
        getServer().getServicesManager().register(Plots.class, plots, this, ServicePriority.Normal);
        // Created empty on the first start, loaded from disk afterwards; the main world is not touched
        World world = new WorldCreator(PlotGrid.WORLD).generator(new PlotChunkGenerator()).createWorld();
        if (world != null) {
            world.setSpawnLocation(PlotGrid.SPAWN_X, PlotGrid.SPAWN_Y, PlotGrid.SPAWN_Z);
        }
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
