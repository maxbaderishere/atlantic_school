package dev.codingschool.mcide.testing;

import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** {@link Plots} for McIde's tests: the numbers of Core's grid, the registry is two maps. */
public final class FakePlots implements Plots {
    private final Map<String, PlotCell> byOwner = new HashMap<>();
    private final Map<UUID, PlotCell> byPlayer = new HashMap<>();

    @Override
    public PlotBounds bounds(PlotCell cell) {
        return new PlotBounds(cell.world(), 135 * cell.gx() + 6, 135 * cell.gz() + 6, 128, 65);
    }

    @Override
    public Optional<PlotCell> cellAt(String world, int x, int z) {
        // McIde's tests do not need to find a cell by a column
        return Optional.empty();
    }

    @Override
    public boolean isSpawn(PlotCell cell) {
        return "plots".equals(cell.world()) && cell.gx() == 0 && cell.gz() == 0;
    }

    @Override
    public Optional<PlotCell> ofOwner(String owner) {
        return Optional.ofNullable(byOwner.get(owner));
    }

    @Override
    public Optional<PlotCell> ofPlayer(UUID player) {
        return Optional.ofNullable(byPlayer.get(player));
    }

    @Override
    public void assign(String owner, UUID player, PlotCell cell) {
        if (isSpawn(cell)) {
            throw new IllegalArgumentException("the spawn cell is nobody's plot");
        }
        byOwner.put(owner, cell);
        byPlayer.put(player, cell);
    }
}
