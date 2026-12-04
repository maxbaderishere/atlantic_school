package dev.codingschool.mcide.audit;

/**
 * Where the actions on players are recorded. Now a JSON Lines file of the plugin
 * ({@link JsonLinesAuditLog}); later the school's database, through the API.
 */
@FunctionalInterface
public interface AuditLog {

    void record(AuditEntry entry);
}
