package dev.codingschool.classroom.build;

import org.bukkit.entity.Player;

/**
 * Decides whether a player may build by hand: under {@code allow} place and break anything, under
 * {@code deny} place only by code and break only their own blocks ({@link BreakGuard}). Code from
 * the IDE builds either way: it changes blocks without the events this rule guards.
 *
 * <p>Now {@link BuildSettings} answers: the player's own {@code /build} flag, else the default. Later
 * layers go in front of it: a {@code readonly} sanction, then the rule of the current lesson.
 */
@FunctionalInterface
public interface BuildPolicy {

    /** Whether the player may build by hand right now ({@code allow}). */
    boolean canBuildByHand(Player player);
}
