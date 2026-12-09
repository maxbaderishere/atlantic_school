package dev.codingschool.mcide.actions;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.actions.player.PlayerActions;
import dev.codingschool.mcide.actions.plot.PlotActions;
import dev.codingschool.mcide.actions.plot.PlotResetAction;
import dev.codingschool.mcide.actions.server.ServerActions;
import dev.codingschool.mcide.actions.server.Whitelist;
import dev.codingschool.mcide.actions.world.blocks.BlockActions;
import dev.codingschool.mcide.actions.world.effects.EffectActions;
import dev.codingschool.mcide.actions.world.entities.EntityActions;
import dev.codingschool.mcide.config.Limits;
import java.time.Clock;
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
     *
     * @param plots the plot registry of Core; {@code null} without Core, then there are no plot actions
     * @param whitelist the server whitelist; {@code null} leaves out {@code server.whitelist_sync}
     * @param plotReset {@code plot.reset}; {@code null} leaves it out
     */
    public static ActionRegistry defaults(Limits limits, Plots plots, Whitelist whitelist, AuditLog audit, Clock clock,
                                          PlotResetAction plotReset) {
        Builder builder = new Builder();
        BlockActions.register(builder, limits);
        EntityActions.register(builder, limits);
        EffectActions.register(builder, limits);
        PlayerActions.register(builder, limits);
        if (plots != null) {
            PlotActions.register(builder, plots, audit, clock, plotReset);
        }
        if (whitelist != null) {
            ServerActions.register(builder, whitelist, audit, clock);
        }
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
