package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Entity;

/** {@code world.entity_remove}: removes one of the student's entities from the world. */
public final class EntityRemoveAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Entity entity = OwnedEntities.find(call);
        return Task.instant(() -> {
            entity.remove();
            return new JsonObject();
        });
    }
}
