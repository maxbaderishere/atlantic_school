package dev.codingschool.api.audit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.logging.Logger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class JsonLinesAuditLogTest {
    private static final Instant NOW = Instant.parse("2026-12-04T10:15:30Z");
    private static final AuditEntry.Party MAKSIM = new AuditEntry.Party("11111111-1111-1111-1111-111111111111", "Maksim");
    private static final AuditEntry.Party STEVE = new AuditEntry.Party("22222222-2222-2222-2222-222222222222", "Steve");

    @TempDir
    Path dir;
    private Path file;
    private final Logger log = Logger.getAnonymousLogger();

    @BeforeEach
    void setUp() {
        file = dir.resolve("McIde").resolve("audit.log");
        log.setUseParentHandlers(false);
    }

    private List<JsonObject> lines() throws Exception {
        List<JsonObject> lines = new ArrayList<>();
        for (String line : Files.readAllLines(file, StandardCharsets.UTF_8)) {
            lines.add(JsonParser.parseString(line).getAsJsonObject());
        }
        return lines;
    }

    @Test
    void eachEntryIsAppendedAsOneJsonLine() throws Exception {
        try (JsonLinesAuditLog audit = new JsonLinesAuditLog(file, log)) {
            audit.record(new AuditEntry(NOW, "classroom", MAKSIM, "build.deny", STEVE));
            audit.record(new AuditEntry(NOW.plusSeconds(30), "classroom", AuditEntry.Party.CONSOLE, "build.allow", STEVE));
        }

        List<JsonObject> lines = lines();
        assertEquals(2, lines.size());
        JsonObject first = lines.get(0);
        assertEquals("2026-12-04T10:15:30Z", first.get("time").getAsString());
        assertEquals("classroom", first.get("source").getAsString());
        assertEquals("build.deny", first.get("action").getAsString());
        assertEquals("Maksim", first.getAsJsonObject("actor").get("name").getAsString());
        assertEquals(STEVE.id(), first.getAsJsonObject("target").get("id").getAsString());
        assertFalse(first.has("details"));
        assertEquals("console", lines.get(1).getAsJsonObject("actor").get("id").getAsString());
    }

    @Test
    void anEntryWithoutTargetHasDetails() throws Exception {
        try (JsonLinesAuditLog audit = new JsonLinesAuditLog(file, log)) {
            audit.record(new AuditEntry(NOW, "mcide", AuditEntry.Party.API, "api.auth_failed", null,
                    Map.of("address", "/172.18.0.4:50000")));
        }

        JsonObject line = lines().getFirst();
        assertFalse(line.has("target"));
        assertEquals("api", line.getAsJsonObject("actor").get("id").getAsString());
        assertEquals("/172.18.0.4:50000", line.getAsJsonObject("details").get("address").getAsString());
    }

    @Test
    void entriesFromManyThreadsAreAllWrittenByClose() throws Exception {
        int threads = 8;
        int perThread = 50;
        JsonLinesAuditLog audit = new JsonLinesAuditLog(file, log);
        List<Thread> workers = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            String name = "thread" + t;
            Thread worker = new Thread(() -> {
                for (int i = 0; i < perThread; i++) {
                    audit.record(new AuditEntry(NOW, "mcide", AuditEntry.Party.API, "test.event", null,
                            Map.of("n", name + "-" + i)));
                }
            });
            workers.add(worker);
            worker.start();
        }
        for (Thread worker : workers) {
            worker.join();
        }
        audit.close();

        Set<String> seen = new HashSet<>();
        for (JsonObject line : lines()) {
            seen.add(line.getAsJsonObject("details").get("n").getAsString());
        }
        assertEquals(threads * perThread, seen.size());
    }

    @Test
    void anEntryAfterCloseIsWrittenAtOnce() throws Exception {
        JsonLinesAuditLog audit = new JsonLinesAuditLog(file, log);
        audit.close();

        audit.record(new AuditEntry(NOW, "mcide", AuditEntry.Party.CONSOLE, "late.event", null));

        assertEquals("late.event", lines().getFirst().get("action").getAsString());
    }
}
