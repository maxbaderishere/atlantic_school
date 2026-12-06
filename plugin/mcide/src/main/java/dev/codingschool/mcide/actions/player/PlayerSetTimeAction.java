package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Task;
import java.util.OptionalInt;
import org.bukkit.entity.Player;

/**
 * {@code player.set_time}: the time of day only this player sees; the world and the other players
 * keep theirs.
 *
 * <p>With {@code time} (ticks, 0 to 23999: 1000 is morning, 6000 noon, 13000 night) the player's
 * sky stops at that time. Without it the player sees the world's time again. Bukkit does not keep
 * the player's time, so it goes back to the world's when the player rejoins.
 */
public final class PlayerSetTimeAction implements Action {
    /** Ticks in a Minecraft day: {@code time} is below this. */
    public static final int TICKS_PER_DAY = 24_000;

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        OptionalInt time = args.optInt("time");
        if (time.isPresent() && (time.getAsInt() < 0 || time.getAsInt() >= TICKS_PER_DAY)) {
            throw new ActionException(ErrorCode.BAD_REQUEST,
                    "'time' must be from 0 to " + (TICKS_PER_DAY - 1));
        }

        return Task.instant(() -> {
            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            if (time.isPresent()) {
                player.setPlayerTime(time.getAsInt(), false);  // not relative: the sky stays at this time
                result.addProperty("time", time.getAsInt());
            } else {
                player.resetPlayerTime();
                result.add("time", JsonNull.INSTANCE);
            }
            return result;
        });
    }
}
