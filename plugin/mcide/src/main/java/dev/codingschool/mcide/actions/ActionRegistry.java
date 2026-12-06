package dev.codingschool.mcide.actions;

import dev.codingschool.mcide.McIdeConfig;
import dev.codingschool.mcide.actions.player.PlayerActions;
import dev.codingschool.mcide.actions.world.blocks.BlockActions;
import dev.codingschool.mcide.actions.world.effects.EffectActions;
import dev.codingschool.mcide.actions.world.entities.EntityActions;
import java.util.LinkedHashMap;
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

    /**
     * The actions the plugin ships with, area by area, as the API groups its commands. To add one,
     * write an {@link Action} and register it in the {@code register} of its area.
     */
    public static ActionRegistry defaults(McIdeConfig config) {
        Builder builder = new Builder();
        BlockActions.register(builder, config);
        EntityActions.register(builder, config);
        EffectActions.register(builder, config);
        PlayerActions.register(builder, config);
        return builder.build();
    }

    public Optional<Action> find(String name) {
        return Optional.ofNullable(actions.get(name));
    }

    /** Collects the actions of the areas; a name registered twice stops the plugin from starting. */
    public static final class Builder {
        private final Map<String, Action> actions = new LinkedHashMap<>();

        /**
         * @throws IllegalArgumentException if an action is already registered under this name
         */
        public Builder add(String name, Action action) {
            if (actions.putIfAbsent(name, action) != null) {
                throw new IllegalArgumentException("Action '" + name + "' is registered twice");
            }
            return this;
        }

        public ActionRegistry build() {
            return new ActionRegistry(actions);
        }
    }
}
