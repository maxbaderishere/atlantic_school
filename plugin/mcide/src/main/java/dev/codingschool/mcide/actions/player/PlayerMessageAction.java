package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Texts;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Task;
import net.kyori.adventure.text.Component;
import org.bukkit.entity.Player;

/**
 * {@code player.message}: sends a chat message that only the player sees.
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
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        String text = args.getString("text");
        if (text.length() > maxLength) {
            throw new ActionException(ErrorCode.BAD_REQUEST,
                    "'text' must be at most " + maxLength + " characters");
        }

        Player player = Players.find(args);

        String plain = Texts.plain(text);
        if (plain.isBlank()) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'text' has no visible characters");
        }
        return Task.instant(() -> {
            player.sendMessage(Component.text(plain));
            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            return result;
        });
    }
}
