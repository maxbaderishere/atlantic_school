package dev.codingschool.classroom.build;

import org.bukkit.block.Block;
import org.bukkit.entity.Player;

/**
 * Where a player may build and break by hand at all, whatever their {@code /build} mode: later
 * their own plot and the plots of their union. Outside it nothing is allowed.
 */
@FunctionalInterface
public interface BuildArea {

    /** Everywhere: the rule until plots exist. */
    BuildArea EVERYWHERE = (player, block) -> true;

    boolean mayBuildAt(Player player, Block block);
}
