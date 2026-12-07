package dev.codingschool.mcide.rules;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.workspace.Workspace;
import org.bukkit.World;

/** The height limits of a world: code works only between its lowest and highest block. */
public final class Heights {
    private Heights() {
    }

    /**
     * Checks that a world y coordinate is inside the world's height. The limits in the message are
     * in the workspace's coordinates, as the student writes them.
     *
     * @throws ActionException {@code out_of_world} if it is below the lowest or above the highest block
     */
    public static void check(World world, Workspace workspace, int worldY) throws ActionException {
        if (worldY < world.getMinHeight() || worldY >= world.getMaxHeight()) {
            throw new ActionException(ErrorCode.OUT_OF_WORLD, "y must be from "
                    + (world.getMinHeight() - workspace.originY()) + " to "
                    + (world.getMaxHeight() - 1 - workspace.originY()) + " in world '" + world.getName() + "'");
        }
    }
}
