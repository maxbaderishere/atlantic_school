package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Entity;

/** {@code world.entity_glow}: turns the glowing outline of one of the student's entities on or off. */
public final class EntityGlowAction implements Action {

    @Override
    public Task start(Args args) throws ActionException {
        Entity entity = OwnedEntities.find(args);
        boolean on = args.optBoolean("on").orElse(true);
        return Task.instant(() -> {
            entity.setGlowing(on);
            return new JsonObject();
        });
    }
}
