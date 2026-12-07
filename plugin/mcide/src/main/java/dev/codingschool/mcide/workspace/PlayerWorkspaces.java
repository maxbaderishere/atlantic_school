package dev.codingschool.mcide.workspace;

import dev.codingschool.api.plots.Plots;
import java.util.UUID;

/**
 * Finds the workspace of a player in the game, for what the game shows them (the block inspector).
 *
 * <p>The counterpart of {@link Workspaces}, which is keyed by the plot of a request. The plot of a
 * player comes from Core's registry ({@link Plots#ofPlayer}); a player without a plot sees world
 * coordinates.
 */
@FunctionalInterface
public interface PlayerWorkspaces {

    Workspace forPlayer(UUID player);

    /** Everyone sees world coordinates: the setup without Core's plots. */
    static PlayerWorkspaces wholeWorld() {
        return player -> WholeWorld.INSTANCE;
    }

    /** The plot of the player from Core, or the whole world if they have none. */
    static PlayerWorkspaces of(Plots plots) {
        return player -> plots.ofPlayer(player)
                .<Workspace>map(cell -> Area.of(plots.bounds(cell)))
                .orElse(WholeWorld.INSTANCE);
    }
}
