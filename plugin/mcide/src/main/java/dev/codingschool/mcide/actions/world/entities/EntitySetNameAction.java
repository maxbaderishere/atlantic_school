package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import java.util.Optional;
import net.kyori.adventure.text.Component;
import org.bukkit.entity.Entity;

/**
 * {@code world.entity_set_name}: gives one of the student's entities a name that is always visible, or
 * removes the name when {@code name} is absent or null. The name is plain text, like in
 * {@code world.spawn_entity}.
 */
public final class EntitySetNameAction implements Action {
    private final int maxNameLength;

    /** @param maxNameLength longest name accepted ({@code MAX_ENTITY_NAME_LENGTH}); the API checks the same limit */
    public EntitySetNameAction(int maxNameLength) {
        this.maxNameLength = maxNameLength;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Entity entity = OwnedEntities.find(call);
        Optional<String> name = SpawnEntityAction.visibleName(call.args(), maxNameLength);
        return Task.instant(() -> {
            JsonObject result = new JsonObject();
            if (name.isPresent()) {
                entity.customName(Component.text(name.get()));
                entity.setCustomNameVisible(true);
                result.addProperty("name", name.get());
            } else {
                entity.customName(null);
                entity.setCustomNameVisible(false);
                result.add("name", JsonNull.INSTANCE);
            }
            return result;
        });
    }
}
