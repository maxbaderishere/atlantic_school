package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.rules.Heights;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Mob;
import org.bukkit.persistence.PersistentDataType;

/**
 * {@code world.entity_move_to}: sends one of the student's mobs walking to the centre of a block and
 * answers at once. The target is kept in the mob's persistent data so that {@code world.entity_status}
 * can tell later whether it arrived.
 * <p>Refusals: {@code cannot_walk} (not a mob), {@code entity_frozen}, and when the path finder finds
 * no way, the reason from {@link WalkProblems}: {@code target_blocked}, {@code target_in_air},
 * {@code too_far} or {@code no_path}.
 */
public final class EntityMoveToAction implements Action {
    private final Navigator navigator;

    /** @param navigator path finding; tests pass a fake one */
    public EntityMoveToAction(Navigator navigator) {
        this.navigator = navigator;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Entity entity = OwnedEntities.find(call);
        BlockPos pos = call.blockPos("x", "y", "z");
        World world = entity.getWorld();
        call.checkWorld(world);
        Heights.check(world, call.workspace(), pos.y());
        if (!(entity instanceof Mob mob)) {
            throw new ActionException(ErrorCode.CANNOT_WALK, "This entity cannot walk");
        }
        if (!mob.hasAI()) {
            throw new ActionException(ErrorCode.ENTITY_FROZEN, "The entity is frozen: unfreeze it first");
        }
        Location target = new Location(world, pos.x() + 0.5, pos.y(), pos.z() + 0.5);
        return Task.instant(() -> {
            // The old walk is over: else CommandedWalkListener would cancel the path finding below
            mob.getPersistentDataContainer().remove(OwnedEntities.TARGET);
            if (!navigator.start(mob, target)) {
                throw WalkProblems.explain(mob, target, navigator.range(mob));
            }
            mob.getPersistentDataContainer().set(OwnedEntities.TARGET, PersistentDataType.STRING,
                    target.getX() + "," + target.getY() + "," + target.getZ());
            return new JsonObject();
        });
    }
}
