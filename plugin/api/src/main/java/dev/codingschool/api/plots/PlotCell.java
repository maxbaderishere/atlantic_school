package dev.codingschool.api.plots;

/**
 * A cell of the plot grid: which plot, counted from the spawn cell {@code (0, 0)}.
 *
 * @param world the world the grid lives in
 * @param gx    the column of the cell, negative to the west
 * @param gz    the row of the cell, negative to the north
 */
public record PlotCell(String world, int gx, int gz) {

    public PlotCell {
        if (world == null || world.isBlank()) {
            throw new IllegalArgumentException("plot world must be named");
        }
    }
}
