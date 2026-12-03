package dev.codingschool.bridge.actions.world;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.data.BlockData;

/** Helpers shared by the world actions. */
final class Blocks {
    private Blocks() {
    }

    /**
     * Parses a block id with optional states, as in commands:
     * {@code stone}, {@code minecraft:stone}, {@code oak_log[axis=x]}.
     */
    static BlockData parse(String id) throws ActionException {
        try {
            return Bukkit.createBlockData(id);
        } catch (IllegalArgumentException e) {
            throw new ActionException(ErrorCode.UNKNOWN_BLOCK, "Unknown block '" + id + "'");
        }
    }

    static void checkHeight(World world, int y) throws ActionException {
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
     * @return whether the block changed
     */
    static boolean set(Block block, BlockData data, String mode, boolean physics) {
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

    /** Describes a block: id, states and the full data string. */
    static JsonObject describe(Block block) {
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
        result.addProperty("x", block.getX());
        result.addProperty("y", block.getY());
        result.addProperty("z", block.getZ());
        result.addProperty("block", block.getType().getKey().toString());
        result.add("states", states);
        result.addProperty("data", full);
        return result;
    }
}
