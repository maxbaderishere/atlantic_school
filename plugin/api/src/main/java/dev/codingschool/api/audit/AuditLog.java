package dev.codingschool.api.audit;

/**
 * The audit log of all the school's plugins. McIde creates it and registers it in the
 * {@code ServicesManager}; other plugins take it from there and record their own events.
 *
 * <p>Now a JSON Lines file ({@link JsonLinesAuditLog}); later the school's database too, through
 * the API.
 */
@FunctionalInterface
public interface AuditLog {

    /** Records an entry. May be called from any thread and does not wait for the disk. */
    void record(AuditEntry entry);
}
