package dev.codingschool.classroom.build;

import org.bukkit.entity.Player;

/**
 * Decides whether a player may place blocks by hand. Breaking by hand is always allowed, and code
 * from the IDE builds either way: it changes blocks without the events this rule guards.
 *
 * <p>Now {@link BuildSettings} answers: the player's own {@code /build} flag, else the default. Later
 * layers go in front of it: a {@code readonly} sanction, then the rule of the current lesson.
 */
@FunctionalInterface
public interface BuildPolicy {

    /** Whether the player may place blocks by hand right now. */
    boolean canBuildByHand(Player player);
}
