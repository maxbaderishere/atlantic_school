package dev.codingschool.mcide.actions.player;

import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.config.Limits;
import dev.codingschool.mcide.rules.Effects;
import dev.codingschool.mcide.rules.Items;

/** The actions on the student's own player, the plugin's side of the API's {@code PlayerCommand}. */
public final class PlayerActions {
    private PlayerActions() {
    }

    public static void register(ActionRegistry.Builder actions, Limits limits) {
        Items items = new Items(limits.forbiddenItems(), limits.maxItemCount());
        Effects effects = new Effects(limits.forbiddenEffects(), limits.maxEffectSeconds(), limits.maxEffectLevel());
        actions.add("player.position", new PlayerPositionAction())
                .add("player.teleport", new PlayerTeleportAction())
                .add("player.message", new PlayerMessageAction(limits.maxMessageLength()))
                .add("player.set_time", new PlayerSetTimeAction())
                .add("player.set_weather", new PlayerSetWeatherAction())
                .add("player.give", new PlayerGiveAction(items))
                .add("player.clear_inventory", new PlayerClearInventoryAction())
                .add("player.get_inventory", new PlayerGetInventoryAction())
                .add("player.get_xp", new PlayerGetXpAction())
                .add("player.add_xp", new PlayerAddXpAction(limits.maxXpLevels()))
                .add("player.effect", new PlayerEffectAction(effects))
                .add("player.clear_effects", new PlayerClearEffectsAction());
    }
}
