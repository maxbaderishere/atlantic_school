package dev.codingschool.mcide.actions.world.effects;

import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.config.Limits;
import dev.codingschool.mcide.rules.Items;

/** The effect actions, the plugin's side of the API's {@code EFFECT_COMMANDS}. */
public final class EffectActions {
    private EffectActions() {
    }

    public static void register(ActionRegistry.Builder actions, Limits limits) {
        actions.add("world.drop_item", new DropItemAction(new Items(limits.forbiddenItems(), limits.maxItemCount())))
                .add("world.spawn_particle", new SpawnParticleAction(limits.maxParticles()))
                .add("world.play_sound", new PlaySoundAction());
    }
}
