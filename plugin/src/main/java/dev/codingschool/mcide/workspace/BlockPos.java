package dev.codingschool.mcide.workspace;

/** Coordinates of a block. Whether they are world or workspace coordinates depends on the caller. */
public record BlockPos(int x, int y, int z) {
}
