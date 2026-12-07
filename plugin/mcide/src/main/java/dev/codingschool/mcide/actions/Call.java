package dev.codingschool.mcide.actions;

import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.workspace.BlockPos;
import dev.codingschool.mcide.workspace.Workspace;
import java.util.Objects;
import java.util.Optional;
import org.bukkit.Bukkit;
import org.bukkit.World;

/**
 * One request as an action sees it: its arguments and whom it runs for. Coordinates are read through
 * the owner's {@link Workspace}, so actions get world coordinates; the blocks the request changes are
 * marked through its {@link BlockMarker}.
 *
 * @param args      the request arguments
 * @param owner     public id of the user the request runs for; {@code "api"} for the API's own requests
 * @param workspace where the owner works; translates their coordinates both ways
 * @param marker    marks the blocks the request changes as its player's
 */
public record Call(Args args, String owner, Workspace workspace, BlockMarker marker) {

    public Call {
        Objects.requireNonNull(args, "args");
        Objects.requireNonNull(owner, "owner");
        Objects.requireNonNull(workspace, "workspace");
        Objects.requireNonNull(marker, "marker");
    }

    /**
     * Reads three integer arguments as a block in the owner's coordinates.
     *
     * @return the block in world coordinates
     * @throws ActionException {@code bad_request} for a bad argument, {@code out_of_workspace} if the
     *                         block is outside the owner's workspace
     */
    public BlockPos blockPos(String x, String y, String z) throws ActionException {
        return workspace.toWorld(new BlockPos(args.getInt(x), args.getInt(y), args.getInt(z)));
    }

    /**
     * Returns the world the action works in: the world of the owner's workspace, or, for the whole
     * world, the one named in {@code world} (the main world if the argument is absent).
     *
     * @throws ActionException {@code out_of_workspace} if the workspace has a world and
     *                         {@code world} names another one, {@code world_not_found} if there is no
     *                         such world
     */
    public World world() throws ActionException {
        Optional<String> requested = args.optString("world");
        Optional<String> own = workspace.world();
        String name;
        if (own.isPresent()) {
            if (requested.isPresent() && !requested.get().equals(own.get())) {
                throw new ActionException(ErrorCode.OUT_OF_WORKSPACE,
                        "World '" + requested.get() + "' is outside your area");
            }
            name = own.get();
        } else if (requested.isPresent()) {
            name = requested.get();
        } else {
            return Bukkit.getWorlds().get(0);
        }
        World world = Bukkit.getWorld(name);
        if (world == null) {
            throw new ActionException(ErrorCode.WORLD_NOT_FOUND, "No world named '" + name + "'");
        }
        return world;
    }

    /**
     * Checks that a world, such as the one an entity stands in, is the world of the owner's workspace.
     *
     * @throws ActionException {@code out_of_workspace} if the workspace has a world and it is another
     */
    public void checkWorld(World world) throws ActionException {
        Optional<String> own = workspace.world();
        if (own.isPresent() && !own.get().equals(world.getName())) {
            throw new ActionException(ErrorCode.OUT_OF_WORKSPACE,
                    "This is in world '" + world.getName() + "', outside your area");
        }
    }
}
