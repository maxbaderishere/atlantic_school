package dev.codingschool.api.plots;

/**
 * The square of a plot in world coordinates: x from {@code originX} to {@code originX + size - 1},
 * the same for z, over the whole height of the world.
 *
 * @param world   the world of the plot
 * @param originX the smallest x of the plot
 * @param originZ the smallest z of the plot
 * @param size    the side of the square, at least 1
 */
public record PlotBounds(String world, int originX, int originZ, int size) {

    public PlotBounds {
        if (world == null || world.isBlank()) {
            throw new IllegalArgumentException("plot world must be named");
        }
        if (size < 1) {
            throw new IllegalArgumentException("plot size must be at least 1");
        }
    }

    /** Whether the column {@code (x, z)} of this world lies inside the square. */
    public boolean contains(String world, int x, int z) {
        return this.world.equals(world)
                && x >= originX && x < originX + size
                && z >= originZ && z < originZ + size;
    }
}
