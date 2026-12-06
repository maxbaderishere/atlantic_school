package dev.codingschool.mcide.actions.world.entities;

import dev.codingschool.mcide.McIdeConfig;
import dev.codingschool.mcide.actions.ActionRegistry;

/** The entity actions, the plugin's side of the API's {@code ENTITY_COMMANDS}. */
public final class EntityActions {
    private EntityActions() {
    }

    public static void register(ActionRegistry.Builder actions, McIdeConfig config) {
        actions.add("world.spawn_entity",
                        new SpawnEntityAction(config.maxEntityNameLength(), config.forbiddenEntities()))
                .add("world.entity_position", new EntityPositionAction())
                .add("world.entity_teleport", new EntityTeleportAction());
    }
}
