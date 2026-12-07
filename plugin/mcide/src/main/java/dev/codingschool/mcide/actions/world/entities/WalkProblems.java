package dev.codingschool.mcide.actions.world.entities;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.Locale;
import org.bukkit.Location;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.entity.Mob;

/**
 * Why a mob found no way to a target, told so that the student knows what to change. It is asked only
 * after the path finder failed, so a guess never stops a walk that would work.
 */
final class WalkProblems {

    private WalkProblems() {
    }

    /**
     * Names the reason the mob cannot reach the target.
     *
     * @param mob    the mob that was sent
     * @param target the centre of the target block, in the mob's world
     * @param range  how far the mob can find a way at a time ({@link Navigator#range})
     * @return the error to answer with: {@code target_blocked}, {@code target_in_air}, {@code too_far}
     *         or, if none of them fits, {@code no_path}
     */
    static ActionException explain(Mob mob, Location target, double range) {
        Block feet = target.getBlock();
        if (feet.isSolid()) {
            return new ActionException(ErrorCode.TARGET_BLOCKED,
                    "There is a block at the target, the entity cannot stand inside it: aim at the block above it");
        }
        Block ground = feet.getRelative(BlockFace.DOWN);
        if (!feet.isLiquid() && !ground.isSolid() && !ground.isLiquid()) {
            return new ActionException(ErrorCode.TARGET_IN_AIR,
                    "There is nothing to stand on at the target: aim at the block right above the ground");
        }
        double distance = mob.getLocation().distance(target);
        if (distance > range) {
            return new ActionException(ErrorCode.TOO_FAR, String.format(Locale.ROOT,
                    "The target is %.0f blocks away, but this entity walks at most %.0f blocks at a time: "
                            + "walk there in shorter steps", distance, range));
        }
        return new ActionException(ErrorCode.NO_PATH,
                "There is no way to the target: walls, water or a drop are in the way, or the way around is too long");
    }
}
