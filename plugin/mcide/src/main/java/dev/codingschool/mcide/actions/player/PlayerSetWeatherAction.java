package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Task;
import java.util.Map;
import java.util.Optional;
import org.bukkit.WeatherType;
import org.bukkit.entity.Player;

/**
 * {@code player.set_weather}: the weather only this player sees; the world and the other players
 * keep theirs.
 *
 * <p>{@code weather} is {@code clear} or {@code rain} (snow where it is cold): Bukkit has no
 * thunderstorm for one player. Without it the player sees the world's weather again. Bukkit does
 * not keep the player's weather, so it goes back to the world's when the player rejoins.
 */
public final class PlayerSetWeatherAction implements Action {
    private static final Map<String, WeatherType> WEATHER = Map.of(
            "clear", WeatherType.CLEAR,
            "rain", WeatherType.DOWNFALL);

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        Optional<String> name = args.optString("weather");
        if (name.isPresent() && !WEATHER.containsKey(name.get())) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'weather' must be one of " + WEATHER.keySet());
        }

        return Task.instant(() -> {
            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            if (name.isPresent()) {
                player.setPlayerWeather(WEATHER.get(name.get()));
                result.addProperty("weather", name.get());
            } else {
                player.resetPlayerWeather();
                result.add("weather", JsonNull.INSTANCE);
            }
            return result;
        });
    }
}
