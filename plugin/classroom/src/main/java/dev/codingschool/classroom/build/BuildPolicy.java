package dev.codingschool.classroom.build;

import org.bukkit.entity.Player;

/**
 * Decides whether a player may build by hand: under {@code allow} place and break anything, under
 * {@code deny} place only by code and break only their own blocks ({@link BreakGuard}). Code from
 * the IDE builds either way: it changes blocks without the events this rule guards.
 *
 * <p>The first who knows answers: the rule of the current lesson (deny for its students), then
 * {@link BuildSettings}, the player's own {@code /build} flag, else the default. Later a
 * {@code readonly} sanction goes in front of them.
 */
@FunctionalInterface
public interface BuildPolicy {

    /** Whether the player may build by hand right now ({@code allow}). */
    boolean canBuildByHand(Player player);
}
