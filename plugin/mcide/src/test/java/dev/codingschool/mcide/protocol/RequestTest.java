package dev.codingschool.mcide.protocol;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class RequestTest {

    @Test
    void parsesAFullRequest() throws Request.Malformed {
        Request request = Request.parse(
                "{\"id\": 4, \"action\": \"world.place\", \"args\": {\"x\": 1}, \"owner\": \"42\", \"player\": \"Steve\"}");

        assertEquals(4, request.id());
        assertEquals("world.place", request.action());
        assertEquals(1, request.args().get("x").getAsInt());
        assertEquals("42", request.owner());
        assertEquals("Steve", request.player());
    }

    @Test
    void missingArgsOwnerAndPlayerHaveDefaults() throws Request.Malformed {
        Request request = Request.parse("{\"id\": 1, \"action\": \"auth\"}");

        assertTrue(request.args().isEmpty());
        assertEquals(Request.API_OWNER, request.owner());
        assertNull(request.player());
    }

    @Test
    void refusesABadPlayerAndKeepsTheId() {
        Request.Malformed error = assertThrows(Request.Malformed.class,
                () -> Request.parse("{\"id\": 6, \"action\": \"world.place\", \"player\": \" \"}"));

        assertEquals(6L, error.id());
    }

    @Test
    void refusesABadOwnerAndKeepsTheId() {
        Request.Malformed error = assertThrows(Request.Malformed.class,
                () -> Request.parse("{\"id\": 5, \"action\": \"world.place\", \"owner\": 42}"));

        assertEquals(5L, error.id());
    }

    @Test
    void refusesNonJsonWithoutId() {
        Request.Malformed error = assertThrows(Request.Malformed.class, () -> Request.parse("{oops"));

        assertNull(error.id());
    }
}
