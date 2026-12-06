package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Effects;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Player;
import org.bukkit.potion.PotionEffect;
import org.bukkit.potion.PotionEffectType;

/**
 * {@code player.effect}: puts a potion effect on the player, like {@code /effect give}. Level 1 is
 * the effect as a potion gives it. Forbidden effects are refused, see {@link Effects}.
 */
public final class PlayerEffectAction implements Action {
    private static final int TICKS_PER_SECOND = 20;

    private final Effects effects;

    public PlayerEffectAction(Effects effects) {
        this.effects = effects;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        PotionEffectType type = effects.effect(args);
        int seconds = effects.seconds(args);
        int level = effects.level(args);

        return Task.instant(() -> {
            player.addPotionEffect(new PotionEffect(type, seconds * TICKS_PER_SECOND, level - 1));

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("effect", type.getKey().toString());
            result.addProperty("seconds", seconds);
            result.addProperty("level", level);
            return result;
        });
    }
}
