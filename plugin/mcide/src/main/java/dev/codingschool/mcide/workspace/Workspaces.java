package dev.codingschool.mcide.workspace;

import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;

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
}
