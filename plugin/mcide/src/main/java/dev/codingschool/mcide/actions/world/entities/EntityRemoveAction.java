package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Entity;

/** {@code world.entity_remove}: removes one of the student's entities from the world. */
public final class EntityRemoveAction implements Action {

    @Override
    public Task start(Args args) throws ActionException {
        Entity entity = OwnedEntities.find(args);
        return Task.instant(() -> {
            entity.remove();
            return new JsonObject();
        });
    }
}
