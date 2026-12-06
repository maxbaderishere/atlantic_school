package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertThrows;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.workspace.WholeWorld;
import org.junit.jupiter.api.Test;

class CallTest {

    @Test
    void aCallAlwaysHasAnOwner() {
        // Entities are found by their owner: a call without one would reach no entity, or any
        assertThrows(NullPointerException.class,
                () -> new Call(new Args(new JsonObject()), null, WholeWorld.INSTANCE, BlockMarker.NONE));
    }
}
