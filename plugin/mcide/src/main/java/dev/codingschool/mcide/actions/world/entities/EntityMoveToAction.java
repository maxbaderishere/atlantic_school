package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.world.Blocks;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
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
 */
public final class EntityMoveToAction implements Action {
    private final Navigator navigator;

    /** @param navigator path finding; tests pass a fake one */
    public EntityMoveToAction(Navigator navigator) {
        this.navigator = navigator;
    }

    @Override
    public Task start(Args args) throws ActionException {
        Entity entity = OwnedEntities.find(args);
        BlockPos pos = args.blockPos("x", "y", "z");
        World world = entity.getWorld();
        Blocks.checkHeight(world, pos.y());
        if (!(entity instanceof Mob mob)) {
            throw new ActionException(ErrorCode.NO_PATH, "This entity cannot walk");
        }
        Location target = new Location(world, pos.x() + 0.5, pos.y(), pos.z() + 0.5);
        return Task.instant(() -> {
            if (!navigator.start(mob, target)) {
                throw new ActionException(ErrorCode.NO_PATH, "There is no way to that place");
            }
            mob.getPersistentDataContainer().set(OwnedEntities.TARGET, PersistentDataType.STRING,
                    target.getX() + "," + target.getY() + "," + target.getZ());
            return new JsonObject();
        });
    }
}
