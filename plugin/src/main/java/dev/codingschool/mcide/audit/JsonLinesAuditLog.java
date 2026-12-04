package dev.codingschool.mcide.audit;

import com.google.gson.JsonObject;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Appends each entry to a file as one JSON object per line, and repeats it in the server log.
 * Writes are rare (a teacher's commands), so the file is opened for each one.
 *
 * <p>A line: {@code {"time":"2026-12-04T10:15:30Z","action":"build.deny",
 * "actor":{"id":"…","name":"Maksim"},"target":{"id":"…","name":"Steve"}}}.
 */
public final class JsonLinesAuditLog implements AuditLog {
    private final Path file;
    private final Logger log;

    /**
     * @param file the log file; it and its folder are created when needed
     * @param log  the server log, which gets each entry too and any write failure
     */
    public JsonLinesAuditLog(Path file, Logger log) {
        this.file = file;
        this.log = log;
    }

    @Override
    public void record(AuditEntry entry) {
        log.info("[audit] " + entry.action() + " by " + entry.actor().name() + " on " + entry.target().name());
        try {
            Files.createDirectories(file.toAbsolutePath().getParent());
            Files.writeString(file, toJson(entry) + "\n", StandardCharsets.UTF_8,
                    StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException e) {
            log.log(Level.WARNING, "Could not write the audit log " + file, e);
        }
    }

    static String toJson(AuditEntry entry) {
        JsonObject json = new JsonObject();
        json.addProperty("time", entry.time().toString());
        json.addProperty("action", entry.action());
        json.add("actor", party(entry.actor()));
        json.add("target", party(entry.target()));
        return json.toString();
    }

    private static JsonObject party(AuditEntry.Party party) {
        JsonObject json = new JsonObject();
        json.addProperty("id", party.id());
        json.addProperty("name", party.name());
        return json;
    }
}
