package dev.codingschool.mcide.workspace;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;

/**
 * The part of the world a user's code works in, and its own coordinates.
 *
 * <p>A student's coordinates are local: local {@code (0, y, 0)} is the world column
 * {@code (originX, originZ)}. Height is not shifted. Every action translates coordinates from the
 * request with {@link #toWorld} and back into the response with {@link #toLocal}, so a plot later
 * only needs a new implementation of this interface.
 *
 * <p>A workspace is a rectangle in x/z (or the whole world): if two corners of a box are inside,
 * the whole box is, which {@code world.fill} relies on. Pure Java, no Bukkit.
 */
public interface Workspace {

    /** World x of local x = 0. */
    int originX();

    /** World z of local z = 0. */
    int originZ();

    /** Whether the world column {@code (worldX, worldZ)} belongs to this workspace. */
    boolean contains(int worldX, int worldZ);

    /**
     * Turns local block coordinates into world ones.
     *
     * @throws ActionException {@code out_of_workspace} if the block is outside the workspace
     */
    default BlockPos toWorld(BlockPos local) throws ActionException {
        BlockPos world = new BlockPos(local.x() + originX(), local.y(), local.z() + originZ());
        if (!contains(world.x(), world.z())) {
            throw new ActionException(ErrorCode.OUT_OF_WORKSPACE,
                    "Block " + local.x() + ", " + local.z() + " is outside your area");
        }
        return world;
    }

    /** Turns world block coordinates into local ones; the block may be outside the workspace. */
    default BlockPos toLocal(BlockPos world) {
        return new BlockPos(world.x() - originX(), world.y(), world.z() - originZ());
    }

    /**
     * Turns an exact local position, such as a teleport target, into a world one.
     *
     * @return {@code {x, y, z}} in the world
     * @throws ActionException {@code out_of_workspace} if the position is outside the workspace
     */
    default double[] toWorld(double x, double y, double z) throws ActionException {
        double worldX = x + originX();
        double worldZ = z + originZ();
        if (!contains((int) Math.floor(worldX), (int) Math.floor(worldZ))) {
            throw new ActionException(ErrorCode.OUT_OF_WORKSPACE,
                    "Position " + x + ", " + z + " is outside your area");
        }
        return new double[] {worldX, y, worldZ};
    }

    /** Turns an exact world position, such as where a player stands, into a local one. */
    default double[] toLocal(double x, double y, double z) {
        return new double[] {x - originX(), y, z - originZ()};
    }
}
