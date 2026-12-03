package dev.codingschool.bridge.actions;

import dev.codingschool.bridge.BridgeConfig;
import dev.codingschool.bridge.actions.player.PlayerMessageAction;
import dev.codingschool.bridge.actions.player.PlayerPositionAction;
import dev.codingschool.bridge.actions.player.PlayerTeleportAction;
import dev.codingschool.bridge.actions.world.FillAction;
import dev.codingschool.bridge.actions.world.GetBlockAction;
import dev.codingschool.bridge.actions.world.PlaceAction;
import dev.codingschool.bridge.actions.world.SpawnEntityAction;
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
    public static ActionRegistry defaults(BridgeConfig config) {
        return new ActionRegistry(Map.of(
                "world.place", new PlaceAction(),
                "world.fill", new FillAction(config.maxFillBlocks()),
                "world.get_block", new GetBlockAction(),
                "world.spawn_entity", new SpawnEntityAction(config.maxEntityNameLength(), config.forbiddenEntities()),
                "player.position", new PlayerPositionAction(),
                "player.teleport", new PlayerTeleportAction(),
                "player.message", new PlayerMessageAction(config.maxMessageLength())
        ));
    }

    public Optional<Action> find(String name) {
        return Optional.ofNullable(actions.get(name));
    }
}
