package dev.codingschool.api.plots;

/**
 * The square of a plot in world coordinates: x from {@code originX} to {@code originX + size - 1},
 * the same for z, over the whole height of the world.
 *
 * @param world   the world of the plot
 * @param originX the smallest x of the plot
 * @param originZ the smallest z of the plot
 * @param size    the side of the square, at least 1
 * @param floorY  the world y of the first block above the plot's ground, where a student's local y = 0 is
 */
public record PlotBounds(String world, int originX, int originZ, int size, int floorY) {

    public PlotBounds {
        if (world == null || world.isBlank()) {
            throw new IllegalArgumentException("plot world must be named");
        }
        if (size < 1) {
            throw new IllegalArgumentException("plot size must be at least 1");
        }
    }

    /**
     * The x of the plot's centre column, where a student's local x = 0 is; for an even size,
     * the east one of the two middle columns.
     */
    public int centerX() {
        return originX + size / 2;
    }

    /**
     * The z of the plot's centre column, where a student's local z = 0 is; for an even size,
     * the south one of the two middle columns.
     */
    public int centerZ() {
        return originZ + size / 2;
    }

    /** Whether the column {@code (x, z)} of this world lies inside the square. */
    public boolean contains(String world, int x, int z) {
        return this.world.equals(world)
                && x >= originX && x < originX + size
                && z >= originZ && z < originZ + size;
    }
}
