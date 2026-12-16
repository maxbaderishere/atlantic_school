package dev.codingschool.mcide.actions.player;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;

/** Finds the player a request runs for: the player actions and {@code plot.reset}. */
public final class Players {
    private Players() {
    }

    /**
     * Finds the online player named in {@code player}. The API sets this argument from the user's
     * access token, so it is always the user's own player.
     *
     * @throws ActionException {@code player_not_found} if they are not in the game
     */
    public static Player find(Args args) throws ActionException {
        String name = args.getString("player");
        Player player = Bukkit.getPlayerExact(name);
        if (player == null) {
            throw new ActionException(ErrorCode.PLAYER_NOT_FOUND, "Player '" + name + "' is not online");
        }
        return player;
    }
}
