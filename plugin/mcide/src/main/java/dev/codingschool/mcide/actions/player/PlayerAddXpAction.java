package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Player;

/**
 * {@code player.add_xp}: adds experience levels, like {@code /xp add <player> <levels> levels}.
 * {@code levels} may be negative to take levels away; the level never goes below 0.
 */
public final class PlayerAddXpAction implements Action {
    private final int maxLevels;

    /** @param maxLevels most levels added or taken in one request ({@code MAX_XP_LEVELS}); the API checks the same */
    public PlayerAddXpAction(int maxLevels) {
        this.maxLevels = maxLevels;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        int levels = args.getInt("levels");
        if (Math.abs(levels) > maxLevels) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'levels' must be from -" + maxLevels + " to " + maxLevels);
        }

        return Task.instant(() -> {
            // giveExpLevels plays the level-up sound like /xp; the clamp keeps the level at 0 or more
            int level = Math.max(0, player.getLevel() + levels);
            player.giveExpLevels(level - player.getLevel());

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("level", player.getLevel());
            return result;
        });
    }
}
