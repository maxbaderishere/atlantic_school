package dev.codingschool.mcide.actions.plot;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.actions.ActionRegistry;
import java.time.Clock;

/** The API's own actions about plots: service requests, not commands of the students' code. */
public final class PlotActions {
    private PlotActions() {
    }

    /** @param reset {@code plot.reset}; {@code null} leaves it out */
    public static void register(ActionRegistry.Builder actions, Plots plots, AuditLog audit, Clock clock,
                                PlotResetAction reset) {
        actions.add("plot.assign", new PlotAssignAction(plots, audit, clock));
        if (reset != null) {
            actions.add("plot.reset", reset);
        }
    }
}
