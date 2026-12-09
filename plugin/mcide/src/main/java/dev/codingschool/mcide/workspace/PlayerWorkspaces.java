package dev.codingschool.mcide.workspace;

import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import org.bukkit.entity.Player;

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
        return of(plots, player -> null);
    }

    /**
     * Like {@link #of(Plots)}, but on the plot of a union they are in a player sees its coordinates,
     * the same ones their code uses there ({@link Workspaces#of(Plots, Function)}).
     *
     * @param online the online player with this UUID, or null
     */
    static PlayerWorkspaces of(Plots plots, Function<UUID, Player> online) {
        return player -> {
            Player found = online.apply(player);
            Optional<PlotCell> cell = found == null ? Optional.empty() : Workspaces.unionPlotUnder(plots, found);
            return cell.or(() -> plots.ofPlayer(player))
                    .<Workspace>map(c -> Area.of(plots.bounds(c)))
                    .orElse(WholeWorld.INSTANCE);
        };
    }
}
