package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.world.Blocks;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.entity.Entity;

/**
 * {@code world.entity_teleport}: moves one of the student's entities to the centre of a block, in the
 * world it is in. The entity keeps the direction it looks.
 */
public final class EntityTeleportAction implements Action {

    @Override
    public Task start(Args args) throws ActionException {
        Entity entity = OwnedEntities.find(args);
        BlockPos pos = args.blockPos("x", "y", "z");
        World world = entity.getWorld();
        Blocks.checkHeight(world, pos.y());
        return Task.instant(() -> {
            Location current = entity.getLocation();
            entity.teleport(new Location(world, pos.x() + 0.5, pos.y(), pos.z() + 0.5,
                    current.getYaw(), current.getPitch()));
            return new JsonObject();
        });
    }
}
