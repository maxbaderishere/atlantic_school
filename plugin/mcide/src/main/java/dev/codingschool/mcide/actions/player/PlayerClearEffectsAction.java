package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Effects;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import java.util.List;
import java.util.Optional;
import org.bukkit.entity.Player;
import org.bukkit.potion.PotionEffect;
import org.bukkit.potion.PotionEffectType;

/**
 * {@code player.clear_effects}: takes potion effects off the player, like {@code /effect clear}.
 * With {@code effect} only that one, otherwise all. Any effect may be taken off.
 */
public final class PlayerClearEffectsAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        Optional<String> id = args.optString("effect");
        Optional<PotionEffectType> only = id.isPresent() ? Optional.of(Effects.parse(id.get())) : Optional.empty();

        return Task.instant(() -> {
            List<PotionEffectType> active = player.getActivePotionEffects().stream()
                    .map(PotionEffect::getType)
                    .filter(type -> only.isEmpty() || type.equals(only.get()))
                    .toList();
            active.forEach(player::removePotionEffect);

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("removed", active.size());
            return result;
        });
    }
}
