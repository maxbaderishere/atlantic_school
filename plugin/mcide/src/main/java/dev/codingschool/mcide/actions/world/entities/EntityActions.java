package dev.codingschool.mcide.actions.world.entities;

import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.config.Limits;

/** The entity actions, the plugin's side of the API's {@code ENTITY_COMMANDS}. */
public final class EntityActions {
    private EntityActions() {
    }

    public static void register(ActionRegistry.Builder actions, Limits limits) {
        actions.add("world.spawn_entity",
                        new SpawnEntityAction(limits.maxEntityNameLength(), limits.forbiddenEntities()))
                .add("world.entity_position", new EntityPositionAction())
                .add("world.entity_teleport", new EntityTeleportAction());
    }
}
