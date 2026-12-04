package dev.codingschool.mcide.audit;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.logging.Logger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class JsonLinesAuditLogTest {
    private static final AuditEntry.Party MAKSIM = new AuditEntry.Party("11111111-1111-1111-1111-111111111111", "Maksim");
    private static final AuditEntry.Party STEVE = new AuditEntry.Party("22222222-2222-2222-2222-222222222222", "Steve");

    @Test
    void eachEntryIsAppendedAsOneJsonLine(@TempDir Path dir) throws Exception {
        Path file = dir.resolve("McIde").resolve("audit.log");
        Logger log = Logger.getAnonymousLogger();
        log.setUseParentHandlers(false);
        JsonLinesAuditLog audit = new JsonLinesAuditLog(file, log);

        audit.record(new AuditEntry(Instant.parse("2026-12-04T10:15:30Z"), MAKSIM, "build.deny", STEVE));
        audit.record(new AuditEntry(Instant.parse("2026-12-04T10:16:00Z"), AuditEntry.Party.CONSOLE, "build.allow", STEVE));

        List<String> lines = Files.readAllLines(file, StandardCharsets.UTF_8);
        assertEquals(2, lines.size());
        JsonObject first = JsonParser.parseString(lines.get(0)).getAsJsonObject();
        assertEquals("2026-12-04T10:15:30Z", first.get("time").getAsString());
        assertEquals("build.deny", first.get("action").getAsString());
        assertEquals("Maksim", first.getAsJsonObject("actor").get("name").getAsString());
        assertEquals(STEVE.id(), first.getAsJsonObject("target").get("id").getAsString());
        JsonObject second = JsonParser.parseString(lines.get(1)).getAsJsonObject();
        assertEquals("console", second.getAsJsonObject("actor").get("id").getAsString());
    }
}
