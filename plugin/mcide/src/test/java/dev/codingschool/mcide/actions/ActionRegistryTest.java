package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.tasks.Task;
import org.junit.jupiter.api.Test;

class ActionRegistryTest {
    private static final Action NOTHING = call -> Task.instant(JsonObject::new);

    @Test
    void theActionsOfTheAreasAreFoundByName() {
        ActionRegistry registry = new ActionRegistry.Builder().add("world.a", NOTHING).add("player.b", NOTHING).build();

        assertEquals(NOTHING, registry.find("player.b").orElseThrow());
        assertTrue(registry.find("world.c").isEmpty());
    }

    @Test
    void aNameRegisteredTwiceStopsTheStart() {
        ActionRegistry.Builder builder = new ActionRegistry.Builder().add("world.a", NOTHING);

        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> builder.add("world.a", NOTHING));
        assertEquals("Action 'world.a' is registered twice", error.getMessage());
    }
}
