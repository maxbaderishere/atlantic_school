package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Results;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.Location;
import org.bukkit.entity.Entity;

/**
 * {@code world.entity_position}: reports where one of the student's entities is and which way it
 * looks, in workspace coordinates.
 */
public final class EntityPositionAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Entity entity = OwnedEntities.find(call);
        return Task.instant(() -> {
            Location location = entity.getLocation();

            JsonObject result = new JsonObject();
            Results.exact(result, call.workspace(), location);
            result.addProperty("yaw", location.getYaw());
            result.addProperty("pitch", location.getPitch());
            result.addProperty("world", location.getWorld().getName());
            return result;
        });
    }
}
