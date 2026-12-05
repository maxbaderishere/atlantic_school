package dev.codingschool.classroom.build;

import dev.codingschool.api.blocks.BlockOwners;
import java.util.Optional;
import java.util.UUID;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.data.BlockData;
import org.bukkit.block.data.Bisected;
import org.bukkit.block.data.type.Bed;

/**
 * Who owns a block, counting both halves of a two-block thing (a door, a tall flower, a bed) as
 * one: the game marks only the half the player clicked, but either half breaks the whole.
 */
final class BlockOwnership {
    private final BlockOwners owners;

    BlockOwnership(BlockOwners owners) {
        this.owners = owners;
    }

    Optional<UUID> ownerOf(Block block) {
        Optional<UUID> own = owners.placedBy(block);
        if (own.isPresent()) {
            return own;
        }
        Block other = otherHalf(block);
        return other == null ? Optional.empty() : owners.placedBy(other);
    }

    /** The other half of a two-block thing, if this block is one and the other half is really there. */
    private static Block otherHalf(Block block) {
        BlockData data = block.getBlockData();
        Block other = null;
        if (data instanceof Bed bed) {
            BlockFace towardsHead = bed.getFacing();
            other = block.getRelative(bed.getPart() == Bed.Part.FOOT ? towardsHead : towardsHead.getOppositeFace());
        } else if (data instanceof Bisected bisected) {
            other = block.getRelative(bisected.getHalf() == Bisected.Half.BOTTOM ? BlockFace.UP : BlockFace.DOWN);
        }
        return other != null && other.getType() == block.getType() ? other : null;
    }
}
