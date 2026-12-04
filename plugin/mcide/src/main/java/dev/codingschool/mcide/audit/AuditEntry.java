package dev.codingschool.mcide.audit;

import java.time.Instant;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;

/**
 * One record of the audit log: who did what to whom. Kept for a future log auditor, so that a
 * teacher's or an admin's actions on players can be checked later.
 *
 * @param time   when it happened
 * @param actor  who did it
 * @param action what was done, dotted like the plugin's actions: {@code build.deny}
 * @param target to whom
 */
public record AuditEntry(Instant time, Party actor, String action, Party target) {

    /**
     * A player, or the server console.
     *
     * @param id   the player's UUID, or {@code console}
     * @param name the player's name at that moment, or {@code CONSOLE}
     */
    public record Party(String id, String name) {
        public static final Party CONSOLE = new Party("console", "CONSOLE");

        public static Party of(Player player) {
            return new Party(player.getUniqueId().toString(), player.getName());
        }

        /** A player who ran a command; anything else (console, RCON, command block) counts as the console. */
        public static Party of(CommandSender sender) {
            return sender instanceof Player player ? of(player) : CONSOLE;
        }
    }
}
