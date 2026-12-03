package dev.codingschool.bridge.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.actions.Texts;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import net.kyori.adventure.text.Component;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;

/**
 * {@code player.message}: sends a chat message that only the given player sees.
 *
 * <p>The text is shown as plain text. Formatting codes ({@code §}) and control characters such as
 * line breaks are removed, so a message cannot be coloured to look like a server notice or span
 * several chat lines.
 */
public final class PlayerMessageAction implements Action {
    private final int maxLength;

    /** @param maxLength longest text accepted ({@code MAX_MESSAGE_LENGTH}); the API checks the same limit */
    public PlayerMessageAction(int maxLength) {
        this.maxLength = maxLength;
    }

    @Override
    public JsonObject run(Args args) throws ActionException {
        String name = args.getString("player");
        String text = args.getString("text");
        if (text.length() > maxLength) {
            throw new ActionException(ErrorCode.BAD_REQUEST,
                    "'text' must be at most " + maxLength + " characters");
        }

        Player player = Bukkit.getPlayerExact(name);
        if (player == null) {
            throw new ActionException(ErrorCode.PLAYER_NOT_FOUND, "Player '" + name + "' is not online");
        }

        String plain = Texts.plain(text);
        if (plain.isBlank()) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'text' has no visible characters");
        }
        player.sendMessage(Component.text(plain));

        JsonObject result = new JsonObject();
        result.addProperty("player", player.getName());
        return result;
    }
}
