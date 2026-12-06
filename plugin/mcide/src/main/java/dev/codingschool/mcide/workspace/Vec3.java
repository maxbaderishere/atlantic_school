package dev.codingschool.mcide.workspace;

/**
 * An exact position, such as where a player stands. Whether it is in world or workspace coordinates
 * depends on the caller.
 */
public record Vec3(double x, double y, double z) {
}
