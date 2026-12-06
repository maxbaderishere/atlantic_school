package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Player;

/**
 * {@code player.get_xp}: the player's experience. {@code level} is the green number above the
 * hotbar, {@code progress} how full the bar is (0 to 1), {@code total} the experience points.
 */
public final class PlayerGetXpAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Player player = Players.find(call.args());

        return Task.instant(() -> {
            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("level", player.getLevel());
            result.addProperty("progress", player.getExp());
            result.addProperty("total", player.getTotalExperience());
            return result;
        });
    }
}
