package dev.codingschool.mcide.workspace;

import dev.codingschool.api.plots.PlotBounds;
import java.util.Optional;

/**
 * A rectangle of one world with its own origin, the shape of a plot. Which area a plot gets is up
 * to Core's plot grid.
 *
 * @param worldName name of the world the area lies in; actions refuse other worlds
 * @param minX      the smallest world x of the area, its west edge
 * @param minZ      the smallest world z of the area, its north edge
 * @param sizeX     width along x, in blocks
 * @param sizeZ     depth along z, in blocks
 * @param originX   world x of local x = 0
 * @param originY   world y of local y = 0
 * @param originZ   world z of local z = 0
 */
public record Area(String worldName, int minX, int minZ, int sizeX, int sizeZ,
                   int originX, int originY, int originZ) implements Workspace {

    public Area {
        if (worldName == null || worldName.isBlank()) {
            throw new IllegalArgumentException("area world must be named");
        }
        if (sizeX < 1 || sizeZ < 1) {
            throw new IllegalArgumentException("area size must be positive: " + sizeX + "x" + sizeZ);
        }
    }

    /** An area whose local (0, y, 0) is its north-west corner, with height not shifted. */
    public Area(String worldName, int minX, int minZ, int sizeX, int sizeZ) {
        this(worldName, minX, minZ, sizeX, sizeZ, minX, 0, minZ);
    }

    /**
     * The square of a plot from Core as a workspace. Local {@code (0, 0, 0)} is the plot's centre
     * column, the first block above its ground ({@code PlotBounds.floorY}), so x and z go from
     * -size/2 to size/2 - 1.
     */
    public static Area of(PlotBounds bounds) {
        return new Area(bounds.world(), bounds.originX(), bounds.originZ(), bounds.size(), bounds.size(),
                bounds.centerX(), bounds.floorY(), bounds.centerZ());
    }

    @Override
    public Optional<String> world() {
        return Optional.of(worldName);
    }

    @Override
    public boolean contains(int worldX, int worldZ) {
        return worldX >= minX && worldX < minX + sizeX
                && worldZ >= minZ && worldZ < minZ + sizeZ;
    }
}
