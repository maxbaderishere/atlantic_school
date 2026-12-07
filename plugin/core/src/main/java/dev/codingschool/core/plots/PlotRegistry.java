package dev.codingschool.core.plots;

import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;

import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * The in-memory registry of plots: geometry comes from {@link PlotGrid}, owners from
 * {@link #assign}. Main thread only, like the other registries of the school's plugins.
 */
public final class PlotRegistry implements Plots {

    /** Creates an empty registry. */
    public PlotRegistry() {
    }

    private final Map<String, PlotCell> cellByOwner = new HashMap<>();
    private final Map<UUID, PlotCell> cellByPlayer = new HashMap<>();
    private final Map<PlotCell, String> ownerByCell = new HashMap<>();
    private final Map<String, UUID> playerByOwner = new HashMap<>();

    @Override
    public PlotBounds bounds(PlotCell cell) {
        return PlotGrid.bounds(cell);
    }

    @Override
    public Optional<PlotCell> cellAt(String world, int x, int z) {
        return PlotGrid.cellAt(world, x, z);
    }

    @Override
    public boolean isSpawn(PlotCell cell) {
        return PlotGrid.isSpawn(cell);
    }

    @Override
    public Optional<PlotCell> ofOwner(String owner) {
        return Optional.ofNullable(cellByOwner.get(owner));
    }

    @Override
    public Optional<PlotCell> ofPlayer(UUID player) {
        return Optional.ofNullable(cellByPlayer.get(player));
    }

    @Override
    public void assign(String owner, UUID player, PlotCell cell) {
        Objects.requireNonNull(owner, "owner");
        Objects.requireNonNull(player, "player");
        Objects.requireNonNull(cell, "cell");
        if (PlotGrid.isSpawn(cell)) {
            throw new IllegalArgumentException("the spawn cell is never given to a player");
        }
        forgetOwner(owner);
        PlotCell playerCell = cellByPlayer.get(player);
        if (playerCell != null) {
            forgetOwner(ownerByCell.get(playerCell));
        }
        String previousOwner = ownerByCell.get(cell);
        if (previousOwner != null) {
            forgetOwner(previousOwner);
        }
        cellByOwner.put(owner, cell);
        cellByPlayer.put(player, cell);
        ownerByCell.put(cell, owner);
        playerByOwner.put(owner, player);
    }

    private void forgetOwner(String owner) {
        PlotCell cell = cellByOwner.remove(owner);
        UUID player = playerByOwner.remove(owner);
        if (cell != null) {
            ownerByCell.remove(cell);
        }
        if (player != null) {
            cellByPlayer.remove(player);
        }
    }
}
