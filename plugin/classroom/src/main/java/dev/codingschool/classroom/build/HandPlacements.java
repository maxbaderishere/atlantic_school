package dev.codingschool.classroom.build;

import dev.codingschool.api.blocks.BlockOwners;
import org.bukkit.block.BlockState;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.BlockMultiPlaceEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.player.PlayerBucketEmptyEvent;

/**
 * Marks what a player places by hand as theirs, in any mode: blocks from the always-allowed list
 * under {@code deny} (a door), anything under {@code allow}, and poured liquids. Then they may break
 * it later even under {@code deny}. Runs last ({@code MONITOR}), so only what really was placed is
 * marked.
 */
public final class HandPlacements implements Listener {
    private final BlockOwners owners;

    public HandPlacements(BlockOwners owners) {
        this.owners = owners;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onPlace(BlockPlaceEvent event) {
        if (event instanceof BlockMultiPlaceEvent multi) {
            // A bed: both of its blocks
            for (BlockState state : multi.getReplacedBlockStates()) {
                owners.markPlaced(state.getBlock(), event.getPlayer().getUniqueId());
            }
        }
        owners.markPlaced(event.getBlockPlaced(), event.getPlayer().getUniqueId());
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onPour(PlayerBucketEmptyEvent event) {
        owners.markPlaced(event.getBlock(), event.getPlayer().getUniqueId());
    }
}
