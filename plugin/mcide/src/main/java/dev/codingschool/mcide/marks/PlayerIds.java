package dev.codingschool.mcide.marks;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.bukkit.OfflinePlayer;
import org.bukkit.Server;
import org.bukkit.entity.Player;

/** Finds a player's UUID by nick without asking Mojang; main thread only. */
final class PlayerIds {
    private PlayerIds() {
    }

    /**
     * @return the UUID of the player online or known to the server; on an offline-mode server,
     *         the UUID it gives that nick; otherwise {@code null}
     */
    static UUID resolve(Server server, String nick) {
        Player online = server.getPlayerExact(nick);
        if (online != null) {
            return online.getUniqueId();
        }
        OfflinePlayer known = server.getOfflinePlayerIfCached(nick);
        if (known != null) {
            return known.getUniqueId();
        }
        if (!server.getOnlineMode()) {
            return offlineId(nick);
        }
        return null;
    }

    /** The UUID an offline-mode server gives a nick. */
    static UUID offlineId(String nick) {
        return UUID.nameUUIDFromBytes(("OfflinePlayer:" + nick).getBytes(StandardCharsets.UTF_8));
    }
}
