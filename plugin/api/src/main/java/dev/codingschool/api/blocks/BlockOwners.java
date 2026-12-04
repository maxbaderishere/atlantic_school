package dev.codingschool.api.blocks;

import java.util.Optional;
import java.util.UUID;
import org.bukkit.block.Block;

/**
 * Who placed a block: the player whose code placed it, or who placed it by hand. A block of the
 * world itself (generated, or placed before the marks existed) has no owner.
 *
 * <p>McIde keeps the marks and registers this service in the {@code ServicesManager}. It marks the
 * blocks code places and unmarks broken, burnt and exploded blocks; a plugin that lets players
 * place blocks by hand marks those with {@link #markPlaced}. Main thread only.
 */
public interface BlockOwners {

    /** The player who placed this block, if it is marked. */
    Optional<UUID> placedBy(Block block);

    /** Marks a block as placed by the player, for a block they placed by hand. */
    void markPlaced(Block block, UUID player);
}
