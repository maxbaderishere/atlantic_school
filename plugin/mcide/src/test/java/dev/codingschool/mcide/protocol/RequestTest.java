package dev.codingschool.mcide.protocol;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.plots.PlotCell;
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
    void parsesThePlot() throws Request.Malformed {
        Request request = Request.parse(
                "{\"id\": 4, \"action\": \"world.place\", \"owner\": \"42\","
                        + " \"plot\": {\"world\": \"plots\", \"gx\": 1, \"gz\": -2}}");

        assertEquals(new PlotCell("plots", 1, -2), request.plot());
    }

    @Test
    void aRequestWithoutAPlotHasNone() throws Request.Malformed {
        assertNull(Request.parse("{\"id\": 1, \"action\": \"auth\"}").plot());
        assertNull(Request.parse("{\"id\": 2, \"action\": \"world.place\", \"plot\": null}").plot());
    }

    @Test
    void refusesABadPlotAndKeepsTheId() {
        String[] bad = {
            "5",
            "{\"gx\": 1, \"gz\": 0}",
            "{\"world\": \" \", \"gx\": 1, \"gz\": 0}",
            "{\"world\": \"plots\", \"gx\": 1.5, \"gz\": 0}",
            "{\"world\": \"plots\", \"gx\": \"1\", \"gz\": 0}",
            "{\"world\": \"plots\", \"gx\": 1}",
        };
        for (String plot : bad) {
            Request.Malformed error = assertThrows(Request.Malformed.class,
                    () -> Request.parse("{\"id\": 7, \"action\": \"world.place\", \"plot\": " + plot + "}"), plot);

            assertEquals(7L, error.id(), plot);
        }
    }

    @Test
    void refusesNonJsonWithoutId() {
        Request.Malformed error = assertThrows(Request.Malformed.class, () -> Request.parse("{oops"));

        assertNull(error.id());
    }
}
