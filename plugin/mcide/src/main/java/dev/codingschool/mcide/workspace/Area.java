package dev.codingschool.mcide.workspace;

/**
 * A rectangle of the world with its own origin, the shape of a future plot: a plot at grid
 * {@code (gx, gz)} of size {@code s} is {@code new Area(gx * s, gz * s, s, s)}.
 *
 * @param originX world x of the area's local x = 0, its west edge
 * @param originZ world z of the area's local z = 0, its north edge
 * @param sizeX   width along x, in blocks
 * @param sizeZ   depth along z, in blocks
 */
public record Area(int originX, int originZ, int sizeX, int sizeZ) implements Workspace {

    public Area {
        if (sizeX < 1 || sizeZ < 1) {
            throw new IllegalArgumentException("area size must be positive: " + sizeX + "x" + sizeZ);
        }
    }

    @Override
    public boolean contains(int worldX, int worldZ) {
        return worldX >= originX && worldX < originX + sizeX
                && worldZ >= originZ && worldZ < originZ + sizeZ;
    }
}
