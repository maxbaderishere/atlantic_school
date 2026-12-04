package dev.codingschool.mcide.inspect;

import dev.codingschool.mcide.workspace.BlockPos;

/**
 * What the inspector shows about a block.
 *
 * @param id        the block id as {@code mc.get_block} returns it: {@code oak_log}, or
 *                  {@code othermod:thing} outside the {@code minecraft} namespace
 * @param world     the world's name, or {@code null} for the main world, where code works by default
 * @param local     the block's coordinates in the player's workspace
 * @param inside    whether the block is in the player's workspace, so their code can reach it
 */
public record BlockInfo(String id, String world, BlockPos local, boolean inside) {

    private static final String VANILLA = "minecraft:";

    /** Drops the {@code minecraft:} namespace, as the student's {@code mc} module does. */
    public static String shortId(String key) {
        return key.startsWith(VANILLA) ? key.substring(VANILLA.length()) : key;
    }
}
