package dev.codingschool.mcide.actions.world;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.workspace.BlockPos;
import dev.codingschool.mcide.workspace.Workspace;
import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.data.BlockData;

/** Helpers shared by the world actions of all areas: blocks, entities and effects. */
public final class Blocks {
    private Blocks() {
    }

    /**
     * Parses a block id with optional states, as in commands:
     * {@code stone}, {@code minecraft:stone}, {@code oak_log[axis=x]}.
     */
    public static BlockData parse(String id) throws ActionException {
        try {
            return Bukkit.createBlockData(id);
        } catch (IllegalArgumentException e) {
            throw new ActionException(ErrorCode.UNKNOWN_BLOCK, "Unknown block '" + id + "'");
        }
    }

    public static void checkHeight(World world, int y) throws ActionException {
        if (y < world.getMinHeight() || y >= world.getMaxHeight()) {
            throw new ActionException(ErrorCode.OUT_OF_WORLD, "y must be from " + world.getMinHeight()
                    + " to " + (world.getMaxHeight() - 1) + " in world '" + world.getName() + "'");
        }
    }

    /**
     * Sets a block the way {@code /setblock} does in the given mode.
     *
     * @param mode    {@code replace}, {@code destroy} (drop the old block as items) or {@code keep} (only into air)
     * @param physics whether neighbours get a block update (water flows, sand falls)
     * @param marker  marks the changed block as the request's player's
     * @return whether the block changed
     */
    public static boolean set(Block block, BlockData data, String mode, boolean physics, BlockMarker marker) {
        if (!change(block, data, mode, physics)) {
            return false;
        }
        // Only a real change marks the block: code placing stone over the world's stone does not
        // make that stone the player's
        marker.changed(block);
        return true;
    }

    private static boolean change(Block block, BlockData data, String mode, boolean physics) {
        if (mode.equals("keep") && !block.getType().isAir()) {
            return false;
        }
        if (block.getBlockData().equals(data)) {
            return false;
        }
        if (mode.equals("destroy") && !block.getType().isAir()) {
            block.breakNaturally();
        }
        block.setBlockData(data, physics);
        return true;
    }

    /** Describes a block: id, states and the full data string, at coordinates local to the workspace. */
    public static JsonObject describe(Block block, Workspace workspace) {
        String full = block.getBlockData().getAsString();
        JsonObject states = new JsonObject();
        int open = full.indexOf('[');
        if (open >= 0 && full.endsWith("]")) {
            for (String pair : full.substring(open + 1, full.length() - 1).split(",")) {
                int eq = pair.indexOf('=');
                if (eq > 0) {
                    states.addProperty(pair.substring(0, eq), pair.substring(eq + 1));
                }
            }
        }

        JsonObject result = new JsonObject();
        result.addProperty("world", block.getWorld().getName());
        BlockPos local = workspace.toLocal(new BlockPos(block.getX(), block.getY(), block.getZ()));
        result.addProperty("x", local.x());
        result.addProperty("y", local.y());
        result.addProperty("z", local.z());
        result.addProperty("block", block.getType().getKey().toString());
        result.add("states", states);
        result.addProperty("data", full);
        return result;
    }
}
