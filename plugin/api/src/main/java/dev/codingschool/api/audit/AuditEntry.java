package dev.codingschool.api.audit;

import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;

/**
 * One record of the audit log, shared by all the school's plugins: who did what, to whom, and from
 * which plugin. Kept for a future log auditor, so that teachers', admins' and the system's actions
 * can be checked later.
 *
 * @param time    when it happened
 * @param source  which plugin recorded it, lower case: {@code mcide}, {@code classroom}
 * @param actor   who did it
 * @param action  what was done, dotted: {@code build.deny}, {@code api.auth_failed}
 * @param target  to whom, or {@code null} if the action has no target
 * @param details plain fields of the event (an address, a reason); empty if there are none
 */
public record AuditEntry(Instant time, String source, Party actor, String action, Party target,
                         Map<String, String> details) {

    public AuditEntry {
        Objects.requireNonNull(time, "time");
        Objects.requireNonNull(source, "source");
        Objects.requireNonNull(actor, "actor");
        Objects.requireNonNull(action, "action");
        details = Map.copyOf(details);
    }

    /** An entry without details. */
    public AuditEntry(Instant time, String source, Party actor, String action, Party target) {
        this(time, source, actor, action, target, Map.of());
    }

    /**
     * A player, the server console, or the API.
     *
     * @param id   the player's UUID, {@code console} or {@code api}
     * @param name the player's name at that moment, {@code CONSOLE} or {@code API}
     */
    public record Party(String id, String name) {
        public static final Party CONSOLE = new Party("console", "CONSOLE");

        /** The school's API (coding_school_api), connected to a plugin. */
        public static final Party API = new Party("api", "API");

        public Party {
            Objects.requireNonNull(id, "id");
            Objects.requireNonNull(name, "name");
        }

        public static Party of(Player player) {
            return new Party(player.getUniqueId().toString(), player.getName());
        }

        /** A player who ran a command; anything else (console, RCON, command block) counts as the console. */
        public static Party of(CommandSender sender) {
            return sender instanceof Player player ? of(player) : CONSOLE;
        }
    }
}
