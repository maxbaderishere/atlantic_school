package dev.codingschool.mcide.marks;

import org.bukkit.block.Block;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.block.BlockBurnEvent;
import org.bukkit.event.block.BlockExplodeEvent;
import org.bukkit.event.entity.EntityExplodeEvent;
import org.bukkit.event.player.PlayerBucketFillEvent;
import org.bukkit.event.world.ChunkUnloadEvent;
import org.bukkit.event.world.WorldSaveEvent;

/**
 * Keeps {@link BlockMarks} in step with the world: a block that is gone loses its mark, and the
 * marks are written when a chunk unloads or a world saves.
 *
 * <p>Blocks placed by hand are not marked here: whoever lets players place by hand decides that
 * ({@code BlockOwners.markPlaced}). Blocks that fall, are pushed by pistons or grow keep their
 * marks where they were; a plot reset will tidy those up.
 */
public final class BlockMarksListener implements Listener {
    private final BlockMarks marks;

    public BlockMarksListener(BlockMarks marks) {
        this.marks = marks;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onBreak(BlockBreakEvent event) {
        marks.clear(event.getBlock());
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onBucketFill(PlayerBucketFillEvent event) {
        marks.clear(event.getBlock());
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onBurn(BlockBurnEvent event) {
        marks.clear(event.getBlock());
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onBlockExplode(BlockExplodeEvent event) {
        clearAll(event.blockList());
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onEntityExplode(EntityExplodeEvent event) {
        clearAll(event.blockList());
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onChunkUnload(ChunkUnloadEvent event) {
        marks.unload(event.getChunk());
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onWorldSave(WorldSaveEvent event) {
        marks.save(event.getWorld());
    }

    private void clearAll(Iterable<Block> blocks) {
        for (Block block : blocks) {
            marks.clear(block);
        }
    }
}
