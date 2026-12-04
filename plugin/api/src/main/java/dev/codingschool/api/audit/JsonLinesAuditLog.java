package dev.codingschool.api.audit;

import com.google.gson.JsonObject;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Appends each entry to a file as one JSON object per line, and repeats it in the server log.
 *
 * <p>Entries come from any thread (the main one, McIde's WebSocket threads) and are written by one
 * background thread in the order they came, so no caller waits for the disk. {@link #close()}
 * writes what is still queued; an entry recorded after that is written at once.
 *
 * <p>A line: {@code {"time":"2026-12-04T10:15:30Z","source":"classroom","action":"build.deny",
 * "actor":{"id":"…","name":"Maksim"},"target":{"id":"…","name":"Steve"}}}. {@code target} is left
 * out when the action has none, {@code details} when it is empty.
 */
public final class JsonLinesAuditLog implements AuditLog, AutoCloseable {
    /** How long {@link #close()} waits for the queued entries. */
    private static final long CLOSE_TIMEOUT_SECONDS = 5;

    private final Path file;
    private final Logger log;
    private final ExecutorService writer;

    /**
     * @param file the log file; it and its folder are created when needed
     * @param log  the server log, which gets each entry too and any write failure
     */
    public JsonLinesAuditLog(Path file, Logger log) {
        this.file = file;
        this.log = log;
        this.writer = Executors.newSingleThreadExecutor(runnable -> {
            Thread thread = new Thread(runnable, "audit-log");
            thread.setDaemon(true);
            return thread;
        });
    }

    @Override
    public void record(AuditEntry entry) {
        log.info("[audit] " + entry.source() + " " + entry.action() + " by " + entry.actor().name()
                + (entry.target() == null ? "" : " on " + entry.target().name()));
        String line = toJson(entry) + "\n";
        try {
            writer.execute(() -> append(line));
        } catch (RejectedExecutionException closed) {
            append(line);
        }
    }

    /** Writes the queued entries and stops the background thread. */
    @Override
    public void close() {
        writer.shutdown();
        try {
            if (!writer.awaitTermination(CLOSE_TIMEOUT_SECONDS, TimeUnit.SECONDS)) {
                log.warning("The audit log did not write all its entries in time");
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    // Synchronized: after close() a caller may write while the background thread finishes
    private synchronized void append(String line) {
        try {
            Files.createDirectories(file.toAbsolutePath().getParent());
            Files.writeString(file, line, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException e) {
            log.log(Level.WARNING, "Could not write the audit log " + file, e);
        }
    }

    static String toJson(AuditEntry entry) {
        JsonObject json = new JsonObject();
        json.addProperty("time", entry.time().toString());
        json.addProperty("source", entry.source());
        json.addProperty("action", entry.action());
        json.add("actor", party(entry.actor()));
        if (entry.target() != null) {
            json.add("target", party(entry.target()));
        }
        if (!entry.details().isEmpty()) {
            JsonObject details = new JsonObject();
            entry.details().entrySet().stream()
                    .sorted(Map.Entry.comparingByKey())
                    .forEach(field -> details.addProperty(field.getKey(), field.getValue()));
            json.add("details", details);
        }
        return json.toString();
    }

    private static JsonObject party(AuditEntry.Party party) {
        JsonObject json = new JsonObject();
        json.addProperty("id", party.id());
        json.addProperty("name", party.name());
        return json;
    }
}
