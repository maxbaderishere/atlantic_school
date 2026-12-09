package dev.codingschool.core.plots;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.plots.PlotCell;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** What owners decide about their plots: closed or open, the union, and that it is saved. */
class PlotRegistryUnionTest {

    private final UUID a = new UUID(0, 1);
    private final UUID b = new UUID(0, 2);
    private final UUID c = new UUID(0, 3);
    private final PlotCell c1 = new PlotCell("plots", 1, 0);
    private final PlotCell c2 = new PlotCell("plots", 1, 1);

    /** A store that keeps the last save in memory. */
    private static final class MemoryStore implements PlotStore {
        List<PlotRecord> saved = new ArrayList<>();
        int saves;

        @Override
        public List<PlotRecord> load() {
            return saved;
        }

        @Override
        public void save(List<PlotRecord> records) {
            saved = List.copyOf(records);
            saves++;
        }
    }

    @Test
    void theOwnerAndTheMembersMayWorkOnAPlot() {
        PlotRegistry registry = new PlotRegistry();
        registry.assign("u1", a, c1);
        assertTrue(registry.addMember(c1, b));

        assertTrue(registry.mayWork(a, c1));
        assertTrue(registry.mayWork(b, c1));
        assertFalse(registry.mayWork(c, c1));
        assertFalse(registry.mayWork(a, c2));
        assertEquals(List.of(c1), registry.memberOf(b));
    }

    @Test
    void theOwnerIsNoMemberAndAFreeCellHasNoUnion() {
        PlotRegistry registry = new PlotRegistry();
        registry.assign("u1", a, c1);

        assertFalse(registry.addMember(c1, a));
        assertFalse(registry.addMember(c2, b));
        assertTrue(registry.addMember(c1, b));
        assertFalse(registry.addMember(c1, b));
        assertTrue(registry.removeMember(c1, b));
        assertFalse(registry.removeMember(c1, b));
    }

    @Test
    void theCrewIsEveryoneWhoSharesAPlot() {
        PlotRegistry registry = new PlotRegistry();
        registry.assign("u1", a, c1);
        registry.assign("u2", b, c2);
        registry.addMember(c1, b);

        assertEquals(Set.of(a, b), registry.crewOf(a));
        assertEquals(Set.of(a, b), registry.crewOf(b));
        assertEquals(Set.of(c), registry.crewOf(c));
    }

    @Test
    void closingAPlotNeedsAnOwner() {
        PlotRegistry registry = new PlotRegistry();
        assertFalse(registry.setClosed(c1, true));
        registry.assign("u1", a, c1);

        assertTrue(registry.setClosed(c1, true));
        assertFalse(registry.setClosed(c1, true));
        assertTrue(registry.isClosed(c1));
        assertTrue(registry.setClosed(c1, false));
        assertFalse(registry.isClosed(c1));
    }

    @Test
    void repeatingTheSameAssignmentKeepsTheFlags() {
        PlotRegistry registry = new PlotRegistry();
        registry.assign("u1", a, c1);
        registry.setClosed(c1, true);
        registry.addMember(c1, b);

        registry.assign("u1", a, c1);

        assertTrue(registry.isClosed(c1));
        assertEquals(Set.of(b), registry.membersOf(c1));
    }

    @Test
    void aNewOwnerOrANewCellDropsTheFlags() {
        PlotRegistry registry = new PlotRegistry();
        registry.assign("u1", a, c1);
        registry.setClosed(c1, true);
        registry.addMember(c1, b);

        registry.assign("u2", c, c1);
        assertFalse(registry.isClosed(c1));
        assertEquals(Set.of(), registry.membersOf(c1));

        registry.setClosed(c1, true);
        registry.assign("u2", c, c2);
        assertFalse(registry.isClosed(c1));
        assertFalse(registry.isClosed(c2));
    }

    @Test
    void everyChangeIsSavedAndLoadedBack() {
        MemoryStore store = new MemoryStore();
        PlotRegistry registry = new PlotRegistry(store);
        registry.assign("u1", a, c1);
        registry.setClosed(c1, true);
        registry.addMember(c1, b);
        assertEquals(3, store.saves);

        PlotRegistry loaded = new PlotRegistry(store);

        assertEquals(registry.records(), loaded.records());
        assertEquals(List.of(new PlotRecord("u1", a, c1, true, Set.of(b))), loaded.records());
        assertTrue(loaded.mayWork(b, c1));
    }

    @Test
    void nothingIsSavedWhenNothingChanged() {
        MemoryStore store = new MemoryStore();
        PlotRegistry registry = new PlotRegistry(store);
        registry.assign("u1", a, c1);
        registry.assign("u1", a, c1);
        registry.setClosed(c1, false);
        registry.removeMember(c1, b);

        assertEquals(1, store.saves);
    }

    @Test
    void theSpawnCellIsNotLoaded() {
        MemoryStore store = new MemoryStore();
        store.saved = List.of(new PlotRecord("u1", a, new PlotCell("plots", 0, 0), false, Set.of()));

        assertEquals(List.of(), new PlotRegistry(store).records());
    }
}
