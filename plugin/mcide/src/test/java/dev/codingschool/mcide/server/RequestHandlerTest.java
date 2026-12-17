package dev.codingschool.mcide.server;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.tasks.TaskScheduler;
import dev.codingschool.mcide.workspace.Area;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.logging.Logger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class RequestHandlerTest {
    private static final String TOKEN = "secret-token";

    /** Records what the handler sends and whether it closed the connection. */
    private static final class FakeSession implements Session {
        final List<JsonObject> sent = new ArrayList<>();
        boolean authenticated;
        boolean rejected;

        @Override
        public boolean authenticated() {
            return authenticated;
        }

        @Override
        public void authenticate() {
            authenticated = true;
        }

        @Override
        public void send(String message) {
            sent.add(JsonParser.parseString(message).getAsJsonObject());
        }

        @Override
        public void reject(String reason) {
            rejected = true;
        }

        @Override
        public String remote() {
            return "test";
        }

        JsonObject last() {
            return sent.get(sent.size() - 1);
        }
    }

    /** test.echo: answers with its "value" argument, the x it read through the workspace and its owner. */
    private static final Action ECHO = call -> {
        String value = call.args().getString("value");
        int worldX = call.blockPos("x", "y", "z").x();
        return Task.instant(() -> {
            JsonObject data = new JsonObject();
            data.addProperty("value", value);
            data.addProperty("world_x", worldX);
            data.addProperty("owner", call.owner());
            return data;
        });
    };

    private static final Instant NOW = Instant.parse("2026-12-04T10:15:30Z");

    private final Set<String> online = new HashSet<>(Set.of("Steve"));
    private final List<PlotCell> plots = new ArrayList<>();
    private final List<AuditEntry> audit = new ArrayList<>();
    private final List<String> players = new ArrayList<>();
    private final List<Integer> sentBeforeGreeting = new ArrayList<>();
    private TaskScheduler scheduler;
    private RequestHandler handler;
    private FakeSession session;

    @BeforeEach
    void setUp() {
        scheduler = new TaskScheduler(2, 100, 100, Logger.getLogger("test"));
        handler = new RequestHandler(TOKEN, new ActionRegistry(Map.of("test.echo", ECHO)), scheduler,
                plot -> {
                    plots.add(plot);
                    return plot == null ? WholeWorld.INSTANCE : new Area("world", 1000, 0, 128, 128);
                },
                player -> {
                    players.add(player);
                    return BlockMarker.NONE;
                },
                online::contains, audit::add, s -> sentBeforeGreeting.add(((FakeSession) s).sent.size()),
                Clock.fixed(NOW, ZoneOffset.UTC), Logger.getLogger("test"));
        session = new FakeSession();
    }

    private void signIn() {
        handler.handle(session, "{\"id\": 1, \"action\": \"auth\", \"args\": {\"token\": \"" + TOKEN + "\"}}");
        session.sent.clear();
    }

    private static String echo(long id, String owner) {
        return "{\"id\": " + id + ", \"action\": \"test.echo\", \"owner\": \"" + owner + "\","
                + " \"args\": {\"value\": \"hi\", \"x\": 5, \"y\": 64, \"z\": 0}}";
    }

    @Test
    void greetsTheApiOnlyAfterTheRightToken() {
        FakeSession wrong = new FakeSession();
        handler.handle(wrong, "{\"id\": 1, \"action\": \"auth\", \"args\": {\"token\": \"wrong\"}}");
        assertTrue(sentBeforeGreeting.isEmpty());

        handler.handle(session, "{\"id\": 2, \"action\": \"auth\", \"args\": {\"token\": \"" + TOKEN + "\"}}");
        assertEquals(List.of(1), sentBeforeGreeting);
    }

    @Test
    void acceptsTheRightToken() {
        handler.handle(session, "{\"id\": 1, \"action\": \"auth\", \"args\": {\"token\": \"" + TOKEN + "\"}}");

        assertTrue(session.authenticated);
        assertTrue(session.last().get("ok").getAsBoolean());
        assertEquals(List.of(new AuditEntry(NOW, McIdeAudit.SOURCE, AuditEntry.Party.API, "api.connect", null,
                Map.of("address", "test"))), audit);
    }

    @Test
    void closesTheConnectionOnAWrongToken() {
        handler.handle(session, "{\"id\": 1, \"action\": \"auth\", \"args\": {\"token\": \"wrong\"}}");

        assertFalse(session.authenticated);
        assertTrue(session.rejected);
        assertEquals("unauthorized", errorCode(session.last()));
        assertEquals(List.of(new AuditEntry(NOW, McIdeAudit.SOURCE, AuditEntry.Party.API, "api.auth_failed", null,
                Map.of("address", "test"))), audit);
    }

    @Test
    void refusesActionsBeforeAuth() {
        handler.handle(session, echo(2, "42"));

        assertEquals("unauthorized", errorCode(session.last()));
        assertEquals(0, scheduler.size("42"));
    }

    @Test
    void answersMalformedRequests() {
        signIn();
        handler.handle(session, "not json");

        assertEquals("bad_request", errorCode(session.last()));
    }

    @Test
    void answersUnknownActions() {
        signIn();
        handler.handle(session, "{\"id\": 3, \"action\": \"world.nuke\", \"args\": {}}");

        assertEquals("unknown_action", errorCode(session.last()));
        assertEquals(3, session.last().get("id").getAsLong());
    }

    @Test
    void queuesTheActionAndAnswersAfterTheTick() {
        signIn();
        handler.handle(session, echo(7, "42"));

        assertTrue(session.sent.isEmpty(), "nothing runs before the tick");
        assertEquals(1, scheduler.size("42"));

        scheduler.tick();

        JsonObject response = session.last();
        assertEquals(7, response.get("id").getAsLong());
        assertTrue(response.get("ok").getAsBoolean());
        assertEquals("hi", response.getAsJsonObject("data").get("value").getAsString());
        // The action runs for the request's owner: entities it spawns are theirs
        assertEquals("42", response.getAsJsonObject("data").get("owner").getAsString());
        assertEquals(Collections.singletonList(null), plots);
    }

    @Test
    void readsCoordinatesThroughTheRequestsPlot() {
        signIn();
        handler.handle(session, "{\"id\": 8, \"action\": \"test.echo\", \"owner\": \"42\","
                + " \"plot\": {\"world\": \"world\", \"gx\": 1, \"gz\": 0},"
                + " \"args\": {\"value\": \"hi\", \"x\": 5, \"y\": 64, \"z\": 0}}");
        scheduler.tick();

        assertEquals(1005, session.last().getAsJsonObject("data").get("world_x").getAsInt());
        assertEquals(List.of(new PlotCell("world", 1, 0)), plots);
    }

    @Test
    void aBadPlotIsABadRequest() {
        signIn();
        handler.handle(session, "{\"id\": 15, \"action\": \"test.echo\", \"owner\": \"42\","
                + " \"plot\": {\"world\": \"plots\", \"gx\": \"x\", \"gz\": 0}, \"args\": {}}");

        assertEquals("bad_request", errorCode(session.last()));
        assertEquals(15, session.last().get("id").getAsLong());
        assertEquals(0, scheduler.size("42"));
    }

    @Test
    void marksTheChangedBlocksAsTheRequestsPlayers() {
        signIn();
        handler.handle(session, "{\"id\": 13, \"action\": \"test.echo\", \"owner\": \"42\", \"player\": \"Steve\","
                + " \"args\": {\"value\": \"hi\", \"x\": 0, \"y\": 0, \"z\": 0}}");
        handler.handle(session, echo(14, "43"));
        scheduler.tick();

        // The marker is picked when the action starts, on the main thread; no player, no marks
        assertEquals(Arrays.asList("Steve", null), players);
    }

    @Test
    void refusesTheCodeOfAPlayerWhoIsNotInTheGame() {
        signIn();
        String request = "{\"id\": 16, \"action\": \"test.echo\", \"owner\": \"42\", \"player\": \"Steve\","
                + " \"args\": {\"value\": \"hi\", \"x\": 0, \"y\": 0, \"z\": 0}}";
        handler.handle(session, request);
        // They leave while the command waits in the queue
        online.clear();
        scheduler.tick();

        assertEquals("player_not_found", errorCode(session.last()));
        assertTrue(players.isEmpty(), "the action did not start");

        online.add("Steve");
        handler.handle(session, request);
        scheduler.tick();

        assertTrue(session.last().get("ok").getAsBoolean());
    }

    @Test
    void requestsWithoutOwnerGoToTheApiQueue() {
        signIn();
        handler.handle(session, "{\"id\": 9, \"action\": \"test.echo\","
                + " \"args\": {\"value\": \"hi\", \"x\": 0, \"y\": 0, \"z\": 0}}");

        assertEquals(1, scheduler.size("api"));
    }

    @Test
    void answersQueueFullPastTheLimit() {
        signIn();
        handler.handle(session, echo(10, "42"));
        handler.handle(session, echo(11, "42"));
        handler.handle(session, echo(12, "42"));

        assertEquals(1, session.sent.size());
        assertEquals(12, session.last().get("id").getAsLong());
        assertEquals("queue_full", errorCode(session.last()));
    }

    private static String errorCode(JsonObject response) {
        assertFalse(response.get("ok").getAsBoolean());
        return response.getAsJsonObject("error").get("code").getAsString();
    }
}
