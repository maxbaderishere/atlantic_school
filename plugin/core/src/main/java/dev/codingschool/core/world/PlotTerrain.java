package dev.codingschool.core.world;

import dev.codingschool.core.plots.PlotGrid;

import org.bukkit.Material;

/**
 * The ground layers of the plots world. These blocks are what {@code default.schem} holds (group F):
 * change them only together with it. Road and border blocks follow decision 1 of the plots plan.
 */
public final class PlotTerrain {

    /** The lowest block of the world: bedrock. */
    static final int BEDROCK_Y = -64;
    /** The top of the deepslate layer. */
    static final int DEEPSLATE_TOP = -1;
    /** The top of the stone layer. */
    static final int STONE_TOP = 60;
    /** The top of the dirt layer. */
    static final int DIRT_TOP = 63;
    /** The surface level: grass, road and border. */
    static final int SURFACE_Y = 64;
    /** The level of the border's slab. */
    static final int SLAB_Y = 65;

    private PlotTerrain() {
    }

    /** The block at height {@code y} in a column of the given part; {@code null} means air. */
    public static Material blockAt(PlotGrid.Part part, int y) {
        if (y < BEDROCK_Y || y > SLAB_Y) {
            return null;
        }
        if (y == BEDROCK_Y) {
            return Material.BEDROCK;
        }
        if (y <= DEEPSLATE_TOP) {
            return Material.DEEPSLATE;
        }
        if (y <= STONE_TOP) {
            return Material.STONE;
        }
        if (y <= DIRT_TOP) {
            return Material.DIRT;
        }
        if (y == SURFACE_Y) {
            return part == PlotGrid.Part.PLOT ? Material.GRASS_BLOCK : Material.STONE;
        }
        return part == PlotGrid.Part.BORDER ? Material.SMOOTH_STONE_SLAB : null;
    }
}
