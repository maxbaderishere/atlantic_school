package dev.codingschool.mcide.workspace;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.Optional;

/**
 * The part of the world a user's code works in, and its own coordinates.
 *
 * <p>A student's coordinates are local: local {@code (0, 0, 0)} is the world block
 * {@code (originX, originY, originZ)}: a plot counts from its centre, one block above the grass; the
 * whole world keeps world coordinates. Every action translates coordinates from the
 * request with {@link #toWorld} and back into the response with {@link #toLocal}, so a plot later
 * only needs a new implementation of this interface.
 *
 * <p>A workspace is a rectangle in x/z of <b>one world</b> (or the whole world): if two corners
 * of a box are inside, the whole box is, which {@code world.fill} relies on. Pure Java, no Bukkit.
 */
public interface Workspace {

    /** The name of the world this workspace lies in; empty means any world. */
    Optional<String> world();

    /** World x of local x = 0. */
    int originX();

    /** World y of local y = 0. */
    int originY();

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
        BlockPos world = new BlockPos(local.x() + originX(), local.y() + originY(), local.z() + originZ());
        if (!contains(world.x(), world.z())) {
            throw new ActionException(ErrorCode.OUT_OF_WORKSPACE,
                    "Block " + local.x() + ", " + local.z() + " is outside your area");
        }
        return world;
    }

    /** Turns world block coordinates into local ones; the block may be outside the workspace. */
    default BlockPos toLocal(BlockPos world) {
        return new BlockPos(world.x() - originX(), world.y() - originY(), world.z() - originZ());
    }

    /**
     * Turns an exact local position, such as a teleport target, into a world one.
     *
     * @return the position in the world
     * @throws ActionException {@code out_of_workspace} if the position is outside the workspace
     */
    default Vec3 toWorld(Vec3 local) throws ActionException {
        Vec3 world = new Vec3(local.x() + originX(), local.y() + originY(), local.z() + originZ());
        if (!contains((int) Math.floor(world.x()), (int) Math.floor(world.z()))) {
            throw new ActionException(ErrorCode.OUT_OF_WORKSPACE,
                    "Position " + local.x() + ", " + local.z() + " is outside your area");
        }
        return world;
    }

    /** Turns an exact world position, such as where a player stands, into a local one. */
    default Vec3 toLocal(Vec3 world) {
        return new Vec3(world.x() - originX(), world.y() - originY(), world.z() - originZ());
    }
}
