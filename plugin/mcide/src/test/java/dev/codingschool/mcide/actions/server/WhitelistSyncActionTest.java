package dev.codingschool.mcide.actions.server;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** {@code server.whitelist_sync} against a fake whitelist. */
class WhitelistSyncActionTest {
    private static final Instant NOW = Instant.parse("2026-12-09T10:00:00Z");

    private final FakeWhitelist whitelist = new FakeWhitelist();
    private final List<AuditEntry> audit = new ArrayList<>();
    private final Action action = new WhitelistSyncAction(whitelist, audit::add, Clock.fixed(NOW, ZoneOffset.UTC));

    /** A whitelist in memory that remembers what was added and removed. */
    private static final class FakeWhitelist implements Whitelist {
        final List<WhitelistDiff.Entry> entries = new ArrayList<>();
        final List<UUID> removed = new ArrayList<>();

        @Override
        public List<WhitelistDiff.Entry> entries() {
            return List.copyOf(entries);
        }

        @Override
        public void add(String nick) {
            entries.add(new WhitelistDiff.Entry(WhitelistDiff.offlineUuid(nick), nick, false));
        }

        @Override
        public void remove(UUID uuid) {
            entries.removeIf(entry -> entry.uuid().equals(uuid));
            removed.add(uuid);
        }
    }

    private static Call call(String json, String owner) {
        return new Call(new Args(JsonParser.parseString(json).getAsJsonObject()), owner, WholeWorld.INSTANCE,
                BlockMarker.NONE);
    }

    private JsonObject sync(String nicksJson) throws ActionException {
        Task task = action.start(call("{\"nicks\": " + nicksJson + "}", Request.API_OWNER));
        while (!task.step(new Budget(1_000_000))) {
            // a big budget finishes any task in one step; the loop is only a guard
        }
        return task.result();
    }

    private static JsonObject counts(int added, int removed) {
        JsonObject json = new JsonObject();
        json.addProperty("added", added);
        json.addProperty("removed", removed);
        return json;
    }

    @Test
    void addsAndRemovesNicksAndRecordsIt() throws ActionException {
        whitelist.entries.add(new WhitelistDiff.Entry(WhitelistDiff.offlineUuid("Gone_1"), "Gone_1", false));

        assertEquals(counts(1, 1), sync("[\"Steve\"]"));

        assertEquals(List.of(new WhitelistDiff.Entry(WhitelistDiff.offlineUuid("Steve"), "Steve", false)),
                whitelist.entries);
        assertEquals(List.of(WhitelistDiff.offlineUuid("Gone_1")), whitelist.removed);
        UUID steve = WhitelistDiff.offlineUuid("Steve");
        UUID gone = WhitelistDiff.offlineUuid("Gone_1");
        assertEquals(List.of(
                new AuditEntry(NOW, McIdeAudit.SOURCE, AuditEntry.Party.API, "whitelist.add",
                        new AuditEntry.Party(steve.toString(), "Steve"), Map.of()),
                new AuditEntry(NOW, McIdeAudit.SOURCE, AuditEntry.Party.API, "whitelist.remove",
                        new AuditEntry.Party(gone.toString(), "Gone_1"), Map.of())), audit);
    }

    @Test
    void theSameListAgainChangesNothing() throws ActionException {
        sync("[\"Steve\", \"Alex_2\"]");
        audit.clear();
        whitelist.removed.clear();

        assertEquals(counts(0, 0), sync("[\"Steve\", \"Alex_2\"]"));

        assertEquals(2, whitelist.entries.size());
        assertTrue(whitelist.removed.isEmpty());
        assertTrue(audit.isEmpty());
    }

    @Test
    void anOperatorIsNotRemoved() throws ActionException {
        UUID admin = new UUID(0, 42);
        whitelist.entries.add(new WhitelistDiff.Entry(admin, "Admin", true));

        assertEquals(counts(1, 0), sync("[\"Steve\"]"));

        assertTrue(whitelist.removed.isEmpty());
    }

    @Test
    void onlyTheApiItselfSyncsTheWhitelist() {
        Call call = call("{\"nicks\": [\"Steve\"]}", "u1");

        ActionException error = assertThrows(ActionException.class, () -> action.start(call));

        assertEquals(ErrorCode.BAD_REQUEST, error.code());
        assertTrue(whitelist.entries.isEmpty());
        assertTrue(audit.isEmpty());
    }

    @Test
    void refusesNicksThatAreNotAnArrayOfNicks() {
        for (String bad : List.of("\"Steve\"", "[\"bad nick\"]", "[\"ab\"]", "[1]", "[null]",
                "[\"Steve_is_way_too_long\"]", "{}")) {
            ActionException error = assertThrows(ActionException.class, () -> sync(bad), bad);
            assertEquals(ErrorCode.BAD_REQUEST, error.code(), bad);
        }
        assertTrue(whitelist.entries.isEmpty());
        assertTrue(audit.isEmpty());
    }

    @Test
    void refusesARequestWithoutNicks() {
        Call call = call("{}", Request.API_OWNER);

        ActionException error = assertThrows(ActionException.class, () -> action.start(call));

        assertEquals(ErrorCode.BAD_REQUEST, error.code());
    }

    @Test
    void refusesTooManyNicks() {
        StringBuilder nicks = new StringBuilder("[");
        for (int i = 0; i <= WhitelistSyncAction.MAX_NICKS; i++) {
            nicks.append(i == 0 ? "" : ",").append("\"Nick_").append(i).append('"');
        }
        nicks.append(']');

        ActionException error = assertThrows(ActionException.class, () -> sync(nicks.toString()));

        assertEquals(ErrorCode.BAD_REQUEST, error.code());
    }
}
