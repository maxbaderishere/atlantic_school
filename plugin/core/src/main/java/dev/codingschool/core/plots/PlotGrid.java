package dev.codingschool.core.plots;

import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;

import java.util.Optional;

/**
 * Geometry of the plot grid in the {@code plots} world. Pure arithmetic, no Bukkit.
 *
 * <p>Along each axis the grid repeats every {@link #STEP} blocks: a road, a border, the plot itself, a border.
 * The constants must not change once plots are handed out: buildings would shift.
 */
final class PlotGrid {

    /** The world that holds the plots. */
    static final String WORLD = "plots";
    /** The side of a plot, in blocks. */
    static final int PLOT = 128;
    /** The width of the border on each side of a plot. */
    static final int BORDER = 1;
    /** The width of the road between two plots' borders. */
    static final int ROAD = 5;
    /** The distance between the same points of two neighbouring plots. */
    static final int STEP = ROAD + BORDER + PLOT + BORDER;
    /** The offset of the plot's first block from the start of its grid step. */
    static final int OFFSET = ROAD + BORDER;

    /** The x of the spawn point, the middle of the spawn cell. */
    static final int SPAWN_X = OFFSET + PLOT / 2;
    /** The z of the spawn point, the middle of the spawn cell. */
    static final int SPAWN_Z = OFFSET + PLOT / 2;
    /** The y of the spawn point, one block above the grass. */
    static final int SPAWN_Y = 65;

    /** What a column of the plots world is. */
    enum Part { ROAD, BORDER, PLOT }

    private PlotGrid() {
    }

    /** The part of the grid the column {@code (x, z)} belongs to. */
    static Part partAt(int x, int z) {
        Part px = axis(x);
        Part pz = axis(z);
        if (px == Part.ROAD || pz == Part.ROAD) {
            return Part.ROAD;
        }
        if (px == Part.BORDER || pz == Part.BORDER) {
            return Part.BORDER;
        }
        return Part.PLOT;
    }

    private static Part axis(int c) {
        int l = Math.floorMod(c, STEP);
        if (l < ROAD) {
            return Part.ROAD;
        }
        if (l == ROAD || l == STEP - 1) {
            return Part.BORDER;
        }
        return Part.PLOT;
    }

    /** The square of the plot in the given cell. */
    static PlotBounds bounds(PlotCell cell) {
        return new PlotBounds(cell.world(), STEP * cell.gx() + OFFSET, STEP * cell.gz() + OFFSET, PLOT);
    }

    /** The cell whose plot contains the column; empty on borders, roads and in other worlds. */
    static Optional<PlotCell> cellAt(String world, int x, int z) {
        if (!WORLD.equals(world) || partAt(x, z) != Part.PLOT) {
            return Optional.empty();
        }
        return Optional.of(new PlotCell(WORLD, Math.floorDiv(x, STEP), Math.floorDiv(z, STEP)));
    }

    /** Whether the cell is the spawn cell {@code (0, 0)}, which is not a plot. */
    static boolean isSpawn(PlotCell cell) {
        return WORLD.equals(cell.world()) && cell.gx() == 0 && cell.gz() == 0;
    }
}
