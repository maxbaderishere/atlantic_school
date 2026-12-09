package dev.codingschool.core.plots;

import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * The registry of plots: geometry comes from {@link PlotGrid}, owners from {@link #assign}, and what
 * the owners decide themselves (closed or open, the union) from the {@code /plot} commands. Every
 * change is saved to a {@link PlotStore}. Main thread only, like the other registries of the school's
 * plugins.
 *
 * <p>The API database stays the source of truth for who owns which cell: {@link #assign} overrides
 * whatever was saved. A plot's flags belong to its owner: they are dropped when the cell gets another
 * owner or the owner moves to another cell.
 */
public final class PlotRegistry implements Plots {

    private final PlotStore store;
    private final Map<String, PlotCell> cellByOwner = new HashMap<>();
    private final Map<UUID, PlotCell> cellByPlayer = new HashMap<>();
    private final Map<PlotCell, String> ownerByCell = new HashMap<>();
    private final Map<String, UUID> playerByOwner = new HashMap<>();
    private final Set<PlotCell> closed = new HashSet<>();
    private final Map<PlotCell, Set<UUID>> members = new HashMap<>();

    /** Creates an empty registry that keeps nothing between restarts. */
    public PlotRegistry() {
        this(PlotStore.NONE);
    }

    /** Creates a registry with the records of the store, saving every change back to it. */
    public PlotRegistry(PlotStore store) {
        this.store = store;
        for (PlotRecord record : store.load()) {
            if (PlotGrid.isSpawn(record.cell())) {
                continue;
            }
            put(record.owner(), record.player(), record.cell());
            if (record.closed()) {
                closed.add(record.cell());
            }
            Set<UUID> union = new LinkedHashSet<>(record.members());
            union.remove(record.player());
            if (!union.isEmpty()) {
                members.put(record.cell(), union);
            }
        }
    }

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
        if (cell.equals(cellByOwner.get(owner)) && player.equals(playerByOwner.get(owner))
                && cell.equals(cellByPlayer.get(player))) {
            return;
        }
        boolean sameOwner = owner.equals(ownerByCell.get(cell));
        boolean wasClosed = closed.contains(cell);
        Set<UUID> union = members.get(cell);

        forgetOwner(owner);
        PlotCell playerCell = cellByPlayer.get(player);
        if (playerCell != null) {
            forgetOwner(ownerByCell.get(playerCell));
        }
        String previousOwner = ownerByCell.get(cell);
        if (previousOwner != null) {
            forgetOwner(previousOwner);
        }
        put(owner, player, cell);
        if (sameOwner) {
            if (wasClosed) {
                closed.add(cell);
            }
            if (union != null) {
                union.remove(player);
                if (!union.isEmpty()) {
                    members.put(cell, union);
                }
            }
        }
        save();
    }

    @Override
    public boolean mayWork(UUID player, PlotCell cell) {
        if (!ownerByCell.containsKey(cell)) {
            return false;
        }
        return cell.equals(cellByPlayer.get(player)) || members.getOrDefault(cell, Set.of()).contains(player);
    }

    @Override
    public Set<UUID> crewOf(UUID player) {
        Set<UUID> crew = new HashSet<>();
        crew.add(player);
        for (PlotCell cell : cellsOf(player)) {
            crew.add(playerOf(cell).orElseThrow());
            crew.addAll(members.getOrDefault(cell, Set.of()));
        }
        return Set.copyOf(crew);
    }

    /** The player who owns the plot in this cell. */
    public Optional<UUID> playerOf(PlotCell cell) {
        String owner = ownerByCell.get(cell);
        return owner == null ? Optional.empty() : Optional.ofNullable(playerByOwner.get(owner));
    }

    /** Whether the owner closed the plot to visitors. */
    public boolean isClosed(PlotCell cell) {
        return closed.contains(cell);
    }

    /**
     * Opens or closes an owned plot to visitors.
     *
     * @return whether anything changed
     */
    public boolean setClosed(PlotCell cell, boolean value) {
        if (!ownerByCell.containsKey(cell)) {
            return false;
        }
        boolean changed = value ? closed.add(cell) : closed.remove(cell);
        if (changed) {
            save();
        }
        return changed;
    }

    /** The players of the plot's union, without its owner. */
    public Set<UUID> membersOf(PlotCell cell) {
        return Set.copyOf(members.getOrDefault(cell, Set.of()));
    }

    /**
     * Adds a player to the union of an owned plot.
     *
     * @return whether they were not a member yet; false for the owner and for a cell nobody owns
     */
    public boolean addMember(PlotCell cell, UUID player) {
        if (!ownerByCell.containsKey(cell) || cell.equals(cellByPlayer.get(player))) {
            return false;
        }
        boolean added = members.computeIfAbsent(cell, c -> new LinkedHashSet<>()).add(player);
        if (added) {
            save();
        }
        return added;
    }

    /**
     * Removes a player from the union of a plot.
     *
     * @return whether they were a member
     */
    public boolean removeMember(PlotCell cell, UUID player) {
        Set<UUID> union = members.get(cell);
        if (union == null || !union.remove(player)) {
            return false;
        }
        if (union.isEmpty()) {
            members.remove(cell);
        }
        save();
        return true;
    }

    /** The plots whose union this player is a member of, in a stable order. */
    public List<PlotCell> memberOf(UUID player) {
        List<PlotCell> cells = new ArrayList<>();
        for (Map.Entry<PlotCell, Set<UUID>> entry : members.entrySet()) {
            if (entry.getValue().contains(player)) {
                cells.add(entry.getKey());
            }
        }
        cells.sort(CELL_ORDER);
        return cells;
    }

    /** All owned plots, in a stable order. */
    public List<PlotCell> ownedCells() {
        List<PlotCell> cells = new ArrayList<>(ownerByCell.keySet());
        cells.sort(CELL_ORDER);
        return cells;
    }

    /** What the store holds: every owned plot with its flags. */
    public List<PlotRecord> records() {
        List<PlotRecord> records = new ArrayList<>();
        for (PlotCell cell : ownedCells()) {
            String owner = ownerByCell.get(cell);
            records.add(new PlotRecord(owner, playerByOwner.get(owner), cell, closed.contains(cell),
                    members.getOrDefault(cell, Set.of())));
        }
        return records;
    }

    private static final Comparator<PlotCell> CELL_ORDER = Comparator.comparing(PlotCell::world)
            .thenComparingInt(PlotCell::gx).thenComparingInt(PlotCell::gz);

    private List<PlotCell> cellsOf(UUID player) {
        List<PlotCell> cells = new ArrayList<>(memberOf(player));
        PlotCell own = cellByPlayer.get(player);
        if (own != null) {
            cells.add(own);
        }
        return cells;
    }

    private void put(String owner, UUID player, PlotCell cell) {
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
            closed.remove(cell);
            members.remove(cell);
        }
        if (player != null) {
            cellByPlayer.remove(player);
        }
    }

    private void save() {
        store.save(records());
    }
}
