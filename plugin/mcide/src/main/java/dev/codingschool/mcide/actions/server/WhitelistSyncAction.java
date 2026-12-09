package dev.codingschool.mcide.actions.server;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import dev.codingschool.mcide.tasks.Task;
import java.time.Clock;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * {@code server.whitelist_sync}: the API sends the full list of school nicks, and the plugin brings the
 * server whitelist in line with it (see {@link WhitelistDiff}): missing nicks are added, others are
 * removed, operators stay.
 *
 * <p>It is the API's own request, sent without an owner. Runs in the main thread; repeating the same
 * list changes nothing and writes nothing to the audit log.
 */
public final class WhitelistSyncAction implements Action {
    /** The most nicks one request may carry. */
    static final int MAX_NICKS = 10_000;
    private static final Pattern NICK = Pattern.compile("[A-Za-z0-9_]{3,16}");

    private final Whitelist whitelist;
    private final AuditLog audit;
    private final Clock clock;

    /**
     * @param whitelist the server whitelist
     * @param audit the audit log that records each change
     * @param clock the time of the audit records
     */
    public WhitelistSyncAction(Whitelist whitelist, AuditLog audit, Clock clock) {
        this.whitelist = whitelist;
        this.audit = audit;
        this.clock = clock;
    }

    @Override
    public Task start(Call call) throws ActionException {
        if (!Request.API_OWNER.equals(call.owner())) {
            throw badRequest("server.whitelist_sync is the API's own request: send it without an owner");
        }
        List<String> nicks = nicks(call.args().raw("nicks"));

        return Task.instant(() -> {
            List<WhitelistDiff.Entry> current = whitelist.entries();
            WhitelistDiff diff = WhitelistDiff.of(nicks, current);
            Map<UUID, String> names = new HashMap<>();
            for (WhitelistDiff.Entry entry : current) {
                if (entry.name() != null) {
                    names.put(entry.uuid(), entry.name());
                }
            }
            for (String nick : diff.add()) {
                whitelist.add(nick);
                record("whitelist.add", WhitelistDiff.offlineUuid(nick), nick);
            }
            for (UUID uuid : diff.remove()) {
                whitelist.remove(uuid);
                record("whitelist.remove", uuid, names.getOrDefault(uuid, uuid.toString()));
            }
            JsonObject result = new JsonObject();
            result.addProperty("added", diff.add().size());
            result.addProperty("removed", diff.remove().size());
            return result;
        });
    }

    private void record(String action, UUID uuid, String name) {
        audit.record(new AuditEntry(clock.instant(), McIdeAudit.SOURCE, AuditEntry.Party.API, action,
                new AuditEntry.Party(uuid.toString(), name), Map.of()));
    }

    private static List<String> nicks(JsonElement raw) throws ActionException {
        if (raw == null || !raw.isJsonArray()) {
            throw badRequest("'nicks' must be an array of nicks");
        }
        JsonArray array = raw.getAsJsonArray();
        if (array.size() > MAX_NICKS) {
            throw badRequest("'nicks' has more than " + MAX_NICKS + " nicks");
        }
        List<String> nicks = new ArrayList<>(array.size());
        for (JsonElement element : array) {
            if (!element.isJsonPrimitive() || !element.getAsJsonPrimitive().isString()
                    || !NICK.matcher(element.getAsString()).matches()) {
                throw badRequest("'nicks' must hold only nicks of 3 to 16 letters, digits and underscores");
            }
            nicks.add(element.getAsString());
        }
        return nicks;
    }

    private static ActionException badRequest(String message) {
        return new ActionException(ErrorCode.BAD_REQUEST, message);
    }
}
