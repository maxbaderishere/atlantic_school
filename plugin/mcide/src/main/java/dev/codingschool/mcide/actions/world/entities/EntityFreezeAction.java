package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Entity;
import org.bukkit.entity.LivingEntity;

/**
 * {@code world.entity_freeze}: stops one of the student's mobs from moving by switching its AI off, or
 * lets it move again. Only living entities have an AI.
 */
public final class EntityFreezeAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Entity entity = OwnedEntities.find(call);
        boolean on = call.args().optBoolean("on").orElse(true);
        if (!(entity instanceof LivingEntity living)) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "This entity cannot be frozen");
        }
        return Task.instant(() -> {
            living.setAI(!on);
            return new JsonObject();
        });
    }
}
