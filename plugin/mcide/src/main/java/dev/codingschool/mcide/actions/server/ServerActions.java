package dev.codingschool.mcide.actions.server;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.mcide.actions.ActionRegistry;
import java.time.Clock;

/** The API's own actions about the server: service requests, not commands of the students' code. */
public final class ServerActions {
    private ServerActions() {
    }

    public static void register(ActionRegistry.Builder actions, Whitelist whitelist, AuditLog audit, Clock clock) {
        actions.add("server.whitelist_sync", new WhitelistSyncAction(whitelist, audit, clock));
    }
}
