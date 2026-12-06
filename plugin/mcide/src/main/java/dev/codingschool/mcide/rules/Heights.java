package dev.codingschool.mcide.rules;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import org.bukkit.World;

/** The height limits of a world: code works only between its lowest and highest block. */
public final class Heights {
    private Heights() {
    }

    /**
     * Checks that a y coordinate is inside the world's height.
     *
     * @throws ActionException {@code out_of_world} if it is below the lowest or above the highest block
     */
    public static void check(World world, int y) throws ActionException {
        if (y < world.getMinHeight() || y >= world.getMaxHeight()) {
            throw new ActionException(ErrorCode.OUT_OF_WORLD, "y must be from " + world.getMinHeight()
                    + " to " + (world.getMaxHeight() - 1) + " in world '" + world.getName() + "'");
        }
    }
}
