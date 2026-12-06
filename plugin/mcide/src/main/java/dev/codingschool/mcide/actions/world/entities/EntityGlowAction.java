package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Entity;

/** {@code world.entity_glow}: turns the glowing outline of one of the student's entities on or off. */
public final class EntityGlowAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Entity entity = OwnedEntities.find(call);
        boolean on = call.args().optBoolean("on").orElse(true);
        return Task.instant(() -> {
            entity.setGlowing(on);
            return new JsonObject();
        });
    }
}
