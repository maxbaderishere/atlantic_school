package dev.codingschool.core.plots;

import dev.codingschool.api.plots.PlotCell;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Everything Core keeps about one owned plot, as it is saved between restarts.
 *
 * @param owner   the public id of the API user who owns the plot
 * @param player  the owner's player
 * @param cell    the plot's cell
 * @param closed  whether the owner closed the plot to visitors ({@code /plot close})
 * @param members the players of the plot's union, without the owner
 */
public record PlotRecord(String owner, UUID player, PlotCell cell, boolean closed, Set<UUID> members) {

    public PlotRecord {
        Objects.requireNonNull(owner, "owner");
        Objects.requireNonNull(player, "player");
        Objects.requireNonNull(cell, "cell");
        members = Set.copyOf(members);
    }
}
