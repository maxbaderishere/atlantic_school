package dev.codingschool.core.world;

import dev.codingschool.core.plots.PlotGrid;

import java.util.Random;

import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.generator.ChunkGenerator;
import org.bukkit.generator.WorldInfo;

/**
 * Generates the flat plots world: the ground layers from {@link PlotTerrain} under the road, border
 * and plot columns of {@link PlotGrid}. No noise, caves, decorations, mobs or structures.
 */
public final class PlotChunkGenerator extends ChunkGenerator {

    private static final int CHUNK = 16;
    /** The first height (exclusive) above the highest generated layer. */
    private static final int TOP_EXCLUSIVE = 66;

    @Override
    public void generateSurface(WorldInfo info, Random random, int chunkX, int chunkZ, ChunkData data) {
        for (int lx = 0; lx < CHUNK; lx++) {
            for (int lz = 0; lz < CHUNK; lz++) {
                PlotGrid.Part part = PlotGrid.partAt(chunkX * CHUNK + lx, chunkZ * CHUNK + lz);
                for (int y = info.getMinHeight(); y < TOP_EXCLUSIVE; y++) {
                    Material material = PlotTerrain.blockAt(part, y);
                    if (material != null) {
                        data.setBlock(lx, y, lz, material);
                    }
                }
            }
        }
    }

    @Override
    public boolean shouldGenerateNoise() {
        return false;
    }

    @Override
    public boolean shouldGenerateSurface() {
        return false;
    }

    @Override
    public boolean shouldGenerateCaves() {
        return false;
    }

    @Override
    public boolean shouldGenerateDecorations() {
        return false;
    }

    @Override
    public boolean shouldGenerateMobs() {
        return false;
    }

    @Override
    public boolean shouldGenerateStructures() {
        return false;
    }

    @Override
    public Location getFixedSpawnLocation(World world, Random random) {
        return new Location(world, PlotGrid.SPAWN_X + 0.5, PlotGrid.SPAWN_Y, PlotGrid.SPAWN_Z + 0.5);
    }
}
