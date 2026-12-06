package dev.codingschool.mcide.actions;

import dev.codingschool.mcide.McIdeConfig;
import dev.codingschool.mcide.actions.player.PlayerAddXpAction;
import dev.codingschool.mcide.actions.player.PlayerClearEffectsAction;
import dev.codingschool.mcide.actions.player.PlayerClearInventoryAction;
import dev.codingschool.mcide.actions.player.PlayerEffectAction;
import dev.codingschool.mcide.actions.player.PlayerGetInventoryAction;
import dev.codingschool.mcide.actions.player.PlayerGetXpAction;
import dev.codingschool.mcide.actions.player.PlayerGiveAction;
import dev.codingschool.mcide.actions.player.PlayerMessageAction;
import dev.codingschool.mcide.actions.player.PlayerPositionAction;
import dev.codingschool.mcide.actions.player.PlayerSetTimeAction;
import dev.codingschool.mcide.actions.player.PlayerSetWeatherAction;
import dev.codingschool.mcide.actions.player.PlayerTeleportAction;
import dev.codingschool.mcide.actions.world.effects.DropItemAction;
import dev.codingschool.mcide.actions.world.blocks.FillAction;
import dev.codingschool.mcide.actions.world.blocks.GetBlockAction;
import dev.codingschool.mcide.actions.world.blocks.PlaceAction;
import dev.codingschool.mcide.actions.world.blocks.PlaceManyAction;
import dev.codingschool.mcide.actions.world.effects.PlaySoundAction;
import dev.codingschool.mcide.actions.world.entities.EntityFreezeAction;
import dev.codingschool.mcide.actions.world.entities.EntityGlowAction;
import dev.codingschool.mcide.actions.world.entities.EntityMoveToAction;
import dev.codingschool.mcide.actions.world.entities.EntityNearbyAction;
import dev.codingschool.mcide.actions.world.entities.EntityPositionAction;
import dev.codingschool.mcide.actions.world.entities.EntityRemoveAction;
import dev.codingschool.mcide.actions.world.entities.EntitySetNameAction;
import dev.codingschool.mcide.actions.world.entities.EntityStatusAction;
import dev.codingschool.mcide.actions.world.entities.EntityTeleportAction;
import dev.codingschool.mcide.actions.world.entities.Navigator;
import dev.codingschool.mcide.actions.world.entities.PaperNavigator;
import dev.codingschool.mcide.actions.world.entities.SpawnEntityAction;
import dev.codingschool.mcide.actions.world.effects.SpawnParticleAction;
import java.util.Map;
import java.util.Optional;

/**
 * Maps action names to actions. A name is {@code <type>.<name>} of the API command,
 * so {@code {"type": "world", "name": "place"}} runs {@code world.place}.
 */
public final class ActionRegistry {
    private final Map<String, Action> actions;

    public ActionRegistry(Map<String, Action> actions) {
        this.actions = Map.copyOf(actions);
    }

    /** The actions the plugin ships with. To add one, write an {@link Action} and register it here. */
    public static ActionRegistry defaults(McIdeConfig config) {
        Navigator navigator = new PaperNavigator();
        Items items = new Items(config.forbiddenItems(), config.maxItemCount());
        Effects effects = new Effects(config.forbiddenEffects(), config.maxEffectSeconds(), config.maxEffectLevel());
        return new ActionRegistry(Map.ofEntries(
                Map.entry("world.place", new PlaceAction()),
                Map.entry("world.fill", new FillAction(config.maxFillBlocks())),
                Map.entry("world.place_many", new PlaceManyAction(config.maxPlaceManyBlocks())),
                Map.entry("world.get_block", new GetBlockAction()),
                Map.entry("world.spawn_entity",
                        new SpawnEntityAction(config.maxEntityNameLength(), config.forbiddenEntities())),
                Map.entry("world.entity_position", new EntityPositionAction()),
                Map.entry("world.entity_teleport", new EntityTeleportAction()),
                Map.entry("world.entity_set_name", new EntitySetNameAction(config.maxEntityNameLength())),
                Map.entry("world.entity_glow", new EntityGlowAction()),
                Map.entry("world.entity_freeze", new EntityFreezeAction()),
                Map.entry("world.entity_move_to", new EntityMoveToAction(navigator)),
                Map.entry("world.entity_status", new EntityStatusAction(navigator)),
                Map.entry("world.entity_remove", new EntityRemoveAction()),
                Map.entry("world.entity_nearby", new EntityNearbyAction(config.maxEntityRadius())),
                Map.entry("world.drop_item", new DropItemAction(items)),
                Map.entry("world.spawn_particle", new SpawnParticleAction(config.maxParticles())),
                Map.entry("world.play_sound", new PlaySoundAction()),
                Map.entry("player.position", new PlayerPositionAction()),
                Map.entry("player.teleport", new PlayerTeleportAction()),
                Map.entry("player.message", new PlayerMessageAction(config.maxMessageLength())),
                Map.entry("player.set_time", new PlayerSetTimeAction()),
                Map.entry("player.set_weather", new PlayerSetWeatherAction()),
                Map.entry("player.give", new PlayerGiveAction(items)),
                Map.entry("player.clear_inventory", new PlayerClearInventoryAction()),
                Map.entry("player.get_inventory", new PlayerGetInventoryAction()),
                Map.entry("player.get_xp", new PlayerGetXpAction()),
                Map.entry("player.add_xp", new PlayerAddXpAction(config.maxXpLevels())),
                Map.entry("player.effect", new PlayerEffectAction(effects)),
                Map.entry("player.clear_effects", new PlayerClearEffectsAction())
        ));
    }

    public Optional<Action> find(String name) {
        return Optional.ofNullable(actions.get(name));
    }
}
