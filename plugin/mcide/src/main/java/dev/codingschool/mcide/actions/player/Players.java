package dev.codingschool.mcide.actions.player;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;

/** Helpers shared by the player actions. */
final class Players {
    private Players() {
    }

    /**
     * Finds the online player named in {@code player}. The API sets this argument from the user's
     * access token, so it is always the user's own player.
     */
    static Player find(Args args) throws ActionException {
        String name = args.getString("player");
        Player player = Bukkit.getPlayerExact(name);
        if (player == null) {
            throw new ActionException(ErrorCode.PLAYER_NOT_FOUND, "Player '" + name + "' is not online");
        }
        return player;
    }
}
