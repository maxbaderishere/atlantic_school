package dev.codingschool.mcide.actions.world.entities;

import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.config.Limits;

/** The entity actions, the plugin's side of the API's {@code ENTITY_COMMANDS}. */
public final class EntityActions {
    private EntityActions() {
    }

    public static void register(ActionRegistry.Builder actions, Limits limits) {
        Navigator navigator = new PaperNavigator();
        actions.add("world.spawn_entity",
                        new SpawnEntityAction(limits.maxEntityNameLength(), limits.forbiddenEntities()))
                .add("world.entity_position", new EntityPositionAction())
                .add("world.entity_teleport", new EntityTeleportAction())
                .add("world.entity_set_name", new EntitySetNameAction(limits.maxEntityNameLength()))
                .add("world.entity_glow", new EntityGlowAction())
                .add("world.entity_freeze", new EntityFreezeAction())
                .add("world.entity_move_to", new EntityMoveToAction(navigator))
                .add("world.entity_status", new EntityStatusAction(navigator))
                .add("world.entity_remove", new EntityRemoveAction())
                .add("world.entity_nearby", new EntityNearbyAction(limits.maxEntityRadius()));
    }
}
