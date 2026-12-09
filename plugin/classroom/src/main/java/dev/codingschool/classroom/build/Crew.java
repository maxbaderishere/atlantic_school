package dev.codingschool.classroom.build;

import java.util.Set;
import java.util.UUID;
import org.bukkit.entity.Player;

/**
 * Whose blocks a player may break under {@code deny}: themselves and everyone they share a plot with
 * ({@code /plot union} in Core, {@code Plots.crewOf}).
 */
@FunctionalInterface
public interface Crew {

    /** Only the player: the rule without Core's plots. */
    Crew ALONE = player -> Set.of(player.getUniqueId());

    /** The players whose blocks this player counts as their own; includes the player. */
    Set<UUID> of(Player player);
}
