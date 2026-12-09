package dev.codingschool.mcide.actions.server;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.logging.Logger;
import net.kyori.adventure.text.Component;
import org.bukkit.OfflinePlayer;
import org.bukkit.Server;
import org.bukkit.entity.Player;

/** {@link Whitelist} backed by the whitelist of a Paper server. */
public final class BukkitWhitelist implements Whitelist {
    private final Server server;
    private final Logger log;

    /** @param server the server whose whitelist is kept */
    public BukkitWhitelist(Server server) {
        this.server = server;
        this.log = server.getLogger();
    }

    @Override
    public List<WhitelistDiff.Entry> entries() {
        List<WhitelistDiff.Entry> entries = new ArrayList<>();
        for (OfflinePlayer player : server.getWhitelistedPlayers()) {
            entries.add(new WhitelistDiff.Entry(player.getUniqueId(), player.getName(), player.isOp()));
        }
        return entries;
    }

    @Override
    public void add(String nick) {
        // In offline mode Paper does not ask Mojang and gives the offline UUID of the nick
        OfflinePlayer player = server.getOfflinePlayer(nick);
        if (!player.getUniqueId().equals(WhitelistDiff.offlineUuid(nick))) {
            log.warning("Whitelisting " + nick + ": the server gave UUID " + player.getUniqueId()
                    + ", not the offline one; is the server in offline mode?");
        }
        player.setWhitelisted(true);
    }

    @Override
    public void remove(UUID uuid) {
        server.getOfflinePlayer(uuid).setWhitelisted(false);
        Player online = server.getPlayer(uuid);
        if (online != null) {
            online.kick(Component.text("You are not on the school's whitelist any more"));
        }
    }
}
