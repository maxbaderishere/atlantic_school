package dev.codingschool.api.plots;

import java.util.Optional;
import java.util.UUID;

/**
 * The plots of the school's world: where they are and whose they are.
 *
 * <p>Core keeps this service in the {@code ServicesManager}. Main thread only. The geometry of the
 * grid is constant in Core; the registry of owners is in memory and is filled by the
 * {@code plot.assign} action, the source of truth is the API database.
 */
public interface Plots {

    /** The square of the plot in this cell. */
    PlotBounds bounds(PlotCell cell);

    /**
     * The cell whose 128x128 square holds the column {@code (x, z)}. Empty on a border, on a road
     * and in other worlds. The spawn cell {@code (0, 0)} is returned too: whether it is a plot is
     * answered by {@link #isSpawn}.
     */
    Optional<PlotCell> cellAt(String world, int x, int z);

    /** Whether the cell is the spawn cell, which is never given to a player. */
    boolean isSpawn(PlotCell cell);

    /** The plot of an API user, by their public id. */
    Optional<PlotCell> ofOwner(String owner);

    /** The plot of a player. */
    Optional<PlotCell> ofPlayer(UUID player);

    /**
     * Remembers a plot for an API user and the player.
     *
     * @throws IllegalArgumentException for the spawn cell
     */
    void assign(String owner, UUID player, PlotCell cell);
}
