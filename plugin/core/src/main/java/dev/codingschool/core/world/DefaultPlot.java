package dev.codingschool.core.world;

import dev.codingschool.core.plots.PlotGrid;

import org.bukkit.Material;

/**
 * The plot as it is given out: the ground layers of {@link PlotTerrain} under every column of the
 * 128x128 square, air above, over the whole height of the world. This is what {@code default.schem}
 * holds when Core writes it itself, and what a reset puts back. Pure Java, no server needed.
 */
public final class DefaultPlot {

    /** The lowest y of the plots world: the schematic starts here. */
    public static final int MIN_Y = PlotTerrain.BEDROCK_Y;
    /** The highest y of the plots world: the schematic ends here, so a reset clears the sky too. */
    public static final int MAX_Y = 319;

    /** Receives the blocks of the default plot, in coordinates from the plot's corner. */
    @FunctionalInterface
    public interface BlockSink {
        /**
         * @param x from 0 to {@link PlotGrid#PLOT} - 1
         * @param y the world y, from {@link #MIN_Y}
         * @param z from 0 to {@link PlotGrid#PLOT} - 1
         */
        void set(int x, int y, int z, Material block);
    }

    private DefaultPlot() {
    }

    /** Gives the sink every block of the default plot that is not air. */
    public static void write(BlockSink sink) {
        for (int y = MIN_Y; y <= MAX_Y; y++) {
            Material block = PlotTerrain.blockAt(PlotGrid.Part.PLOT, y);
            if (block == null) {
                continue;
            }
            for (int x = 0; x < PlotGrid.PLOT; x++) {
                for (int z = 0; z < PlotGrid.PLOT; z++) {
                    sink.set(x, y, z, block);
                }
            }
        }
    }
}
