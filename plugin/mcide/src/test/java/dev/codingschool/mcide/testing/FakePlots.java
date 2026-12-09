package dev.codingschool.mcide.testing;

import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * {@link Plots} for McIde's tests: the numbers of Core's grid (step 135, offset 6, plot 128, copied from
 * {@code PlotGrid}), the registry is a few maps, a union is added with {@link #addMember}.
 */
public final class FakePlots implements Plots {
    private final Map<String, PlotCell> byOwner = new HashMap<>();
    private final Map<UUID, PlotCell> byPlayer = new HashMap<>();
    private final Map<PlotCell, Set<UUID>> members = new HashMap<>();

    @Override
    public PlotBounds bounds(PlotCell cell) {
        return new PlotBounds(cell.world(), 135 * cell.gx() + 6, 135 * cell.gz() + 6, 128, 65);
    }

    @Override
    public Optional<PlotCell> cellAt(String world, int x, int z) {
        int lx = Math.floorMod(x, 135);
        int lz = Math.floorMod(z, 135);
        if (!"plots".equals(world) || lx < 6 || lx > 133 || lz < 6 || lz > 133) {
            return Optional.empty();
        }
        return Optional.of(new PlotCell(world, Math.floorDiv(x, 135), Math.floorDiv(z, 135)));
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

    /** Adds a player to the union of the plot in this cell. */
    public void addMember(PlotCell cell, UUID player) {
        members.computeIfAbsent(cell, c -> new HashSet<>()).add(player);
    }

    @Override
    public boolean mayWork(UUID player, PlotCell cell) {
        if (!byPlayer.containsValue(cell)) {
            return false;
        }
        return cell.equals(byPlayer.get(player)) || members.getOrDefault(cell, Set.of()).contains(player);
    }

    @Override
    public Set<UUID> crewOf(UUID player) {
        Set<UUID> crew = new HashSet<>(Set.of(player));
        for (Map.Entry<UUID, PlotCell> plot : byPlayer.entrySet()) {
            Set<UUID> union = members.getOrDefault(plot.getValue(), Set.of());
            if (plot.getKey().equals(player) || union.contains(player)) {
                crew.add(plot.getKey());
                crew.addAll(union);
            }
        }
        return crew;
    }
}
