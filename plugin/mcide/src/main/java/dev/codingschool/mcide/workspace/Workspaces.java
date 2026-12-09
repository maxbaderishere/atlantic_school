package dev.codingschool.mcide.workspace;

import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.Optional;
import java.util.function.Function;
import org.bukkit.Location;
import org.bukkit.entity.Player;

/**
 * Finds the workspace of a request. Called on the main thread when the request starts (the
 * {@link Plots} service is main thread only). The workspace is the plot named by the request's
 * {@code plot} field; a request without one works in the whole world.
 */
@FunctionalInterface
public interface Workspaces {

    /**
     * The workspace of a plot.
     *
     * @param plot the plot cell the request names; {@code null} for a request without one
     * @throws ActionException {@code bad_request} for the spawn cell, which is nobody's plot
     */
    Workspace forPlot(PlotCell plot) throws ActionException;

    /**
     * The workspace of a request on behalf of a player: by default the plot the request names.
     *
     * @param plot   the plot cell the request names; {@code null} for a request without one
     * @param player the name of the player the request runs for; {@code null} if it has none
     * @throws ActionException {@code bad_request} for the spawn cell, which is nobody's plot
     */
    default Workspace forRequest(PlotCell plot, String player) throws ActionException {
        return forPlot(plot);
    }

    /** Everyone works in the whole world: the setup without Core's plots. */
    static Workspaces wholeWorld() {
        return plot -> WholeWorld.INSTANCE;
    }

    /** The workspace of a request is its plot's square from Core. */
    static Workspaces of(Plots plots) {
        return plot -> {
            if (plot == null) {
                return WholeWorld.INSTANCE;
            }
            if (plots.isSpawn(plot)) {
                throw new ActionException(ErrorCode.BAD_REQUEST, "The spawn cell is nobody's plot");
            }
            return Area.of(plots.bounds(plot));
        };
    }

    /**
     * Like {@link #of(Plots)}, but a player who stands on the plot of a union they are in
     * ({@code /plot union}) works there: their code builds on the plot under their feet, counted from
     * its centre. Anywhere else, and when they are offline, the request's own plot.
     *
     * @param plots  Core's plots
     * @param online the online player with this exact name, or null
     */
    static Workspaces of(Plots plots, Function<String, Player> online) {
        Workspaces own = of(plots);
        return new Workspaces() {
            @Override
            public Workspace forPlot(PlotCell plot) throws ActionException {
                return own.forPlot(plot);
            }

            @Override
            public Workspace forRequest(PlotCell plot, String player) throws ActionException {
                if (plot != null && player != null) {
                    Player found = online.apply(player);
                    Optional<PlotCell> here = found == null ? Optional.empty() : unionPlotUnder(plots, found);
                    if (here.isPresent()) {
                        return Area.of(plots.bounds(here.get()));
                    }
                }
                return forPlot(plot);
            }
        };
    }

    /** The plot under the player's feet if they may work on it; their own plot counts too. */
    static Optional<PlotCell> unionPlotUnder(Plots plots, Player player) {
        Location at = player.getLocation();
        return plots.cellAt(at.getWorld().getName(), at.getBlockX(), at.getBlockZ())
                .filter(cell -> !plots.isSpawn(cell) && plots.mayWork(player.getUniqueId(), cell));
    }
}
