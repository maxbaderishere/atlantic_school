package dev.codingschool.mcide.workspace;

import dev.codingschool.api.plots.PlotBounds;
import java.util.Optional;

/**
 * A rectangle of one world with its own origin, the shape of a plot. Which area a plot gets is up
 * to Core's plot grid.
 *
 * @param worldName name of the world the area lies in; actions refuse other worlds
 * @param originX world x of the area's local x = 0, its west edge
 * @param originZ world z of the area's local z = 0, its north edge
 * @param sizeX   width along x, in blocks
 * @param sizeZ   depth along z, in blocks
 */
public record Area(String worldName, int originX, int originZ, int sizeX, int sizeZ) implements Workspace {

    public Area {
        if (worldName == null || worldName.isBlank()) {
            throw new IllegalArgumentException("area world must be named");
        }
        if (sizeX < 1 || sizeZ < 1) {
            throw new IllegalArgumentException("area size must be positive: " + sizeX + "x" + sizeZ);
        }
    }

    /** The square of a plot from Core as a workspace. */
    public static Area of(PlotBounds bounds) {
        return new Area(bounds.world(), bounds.originX(), bounds.originZ(), bounds.size(), bounds.size());
    }

    @Override
    public Optional<String> world() {
        return Optional.of(worldName);
    }

    @Override
    public boolean contains(int worldX, int worldZ) {
        return worldX >= originX && worldX < originX + sizeX
                && worldZ >= originZ && worldZ < originZ + sizeZ;
    }
}
