package dev.codingschool.mcide.actions.server;

import java.util.List;
import java.util.UUID;

/** The server's whitelist as {@link WhitelistSyncAction} sees it; a seam so the action runs without a server. */
public interface Whitelist {

    /** @return the current whitelist entries */
    List<WhitelistDiff.Entry> entries();

    /**
     * Puts a nick on the whitelist.
     *
     * @param nick exact player nick
     */
    void add(String nick);

    /**
     * Takes a player off the whitelist; an online player is kicked.
     *
     * @param uuid player UUID
     */
    void remove(UUID uuid);
}
