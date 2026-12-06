package dev.codingschool.mcide.actions.world.effects;

import dev.codingschool.mcide.McIdeConfig;
import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.rules.Items;

/** The effect actions, the plugin's side of the API's {@code EFFECT_COMMANDS}. */
public final class EffectActions {
    private EffectActions() {
    }

    public static void register(ActionRegistry.Builder actions, McIdeConfig config) {
        actions.add("world.drop_item", new DropItemAction(new Items(config.forbiddenItems(), config.maxItemCount())))
                .add("world.spawn_particle", new SpawnParticleAction(config.maxParticles()))
                .add("world.play_sound", new PlaySoundAction());
    }
}
