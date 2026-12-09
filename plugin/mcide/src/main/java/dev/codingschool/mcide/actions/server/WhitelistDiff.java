package dev.codingschool.mcide.actions.server;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Changes that bring a server whitelist in line with the list of school nicks.
 *
 * <p>An offline-mode server recognises a player by the UUID derived from the exact nick, so {@code Steve} and
 * {@code steve} are different players: nicks are compared case-sensitively.
 *
 * @param add nicks to put on the whitelist, in the order they were given
 * @param remove UUIDs to take off the whitelist, in the order of the current entries
 */
public record WhitelistDiff(List<String> add, List<UUID> remove) {

    /**
     * One current whitelist entry.
     *
     * @param uuid player UUID
     * @param name last known name; may be null
     * @param op whether the player is a server operator (never removed)
     */
    public record Entry(UUID uuid, String name, boolean op) {}

    /**
     * Returns the UUID an offline-mode server gives to a nick.
     *
     * @param nick exact player nick
     * @return the offline UUID
     */
    public static UUID offlineUuid(String nick) {
        return UUID.nameUUIDFromBytes(("OfflinePlayer:" + nick).getBytes(StandardCharsets.UTF_8));
    }

    /**
     * Computes what to add and what to remove.
     *
     * @param nicks the full list of school nicks
     * @param current the current whitelist entries
     * @return nicks missing from the whitelist and UUIDs of non-operator entries not in {@code nicks}
     */
    public static WhitelistDiff of(Collection<String> nicks, Collection<Entry> current) {
        Set<UUID> known = new HashSet<>();
        for (Entry entry : current) {
            known.add(entry.uuid());
        }
        Set<UUID> wanted = new HashSet<>();
        List<String> add = new ArrayList<>();
        for (String nick : nicks) {
            UUID uuid = offlineUuid(nick);
            if (wanted.add(uuid) && !known.contains(uuid)) {
                add.add(nick);
            }
        }
        List<UUID> remove = new ArrayList<>();
        for (Entry entry : current) {
            if (!entry.op() && !wanted.contains(entry.uuid())) {
                remove.add(entry.uuid());
            }
        }
        return new WhitelistDiff(List.copyOf(add), List.copyOf(remove));
    }
}
