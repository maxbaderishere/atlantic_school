package dev.codingschool.core.plots;

import dev.codingschool.api.plots.PlotCell;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PlotRegistryTest {

    private final UUID a = new UUID(0, 1);
    private final UUID b = new UUID(0, 2);
    private final PlotCell c1 = new PlotCell("plots", 1, 0);
    private final PlotCell c2 = new PlotCell("plots", 1, 1);
    private final PlotRegistry registry = new PlotRegistry();

    @Test
    void assignRemembersTheOwnerAndThePlayer() {
        registry.assign("u1", a, c1);
        assertEquals(Optional.of(c1), registry.ofOwner("u1"));
        assertEquals(Optional.of(c1), registry.ofPlayer(a));
        registry.assign("u1", a, c1);
        assertEquals(Optional.of(c1), registry.ofOwner("u1"));
        assertEquals(Optional.of(c1), registry.ofPlayer(a));
    }

    @Test
    void anotherPlayerOfTheSameOwnerReplacesThePrevious() {
        registry.assign("u1", a, c1);
        registry.assign("u1", b, c1);
        assertEquals(Optional.empty(), registry.ofPlayer(a));
        assertEquals(Optional.of(c1), registry.ofPlayer(b));
    }

    @Test
    void anotherCellOfTheSameOwnerMovesTheRecord() {
        registry.assign("u1", b, c1);
        registry.assign("u1", b, c2);
        assertEquals(Optional.of(c2), registry.ofOwner("u1"));
        assertEquals(Optional.of(c2), registry.ofPlayer(b));
    }

    @Test
    void aCellGivenToAnotherOwnerForgetsTheOldOne() {
        registry.assign("u1", b, c2);
        registry.assign("u2", a, c2);
        assertEquals(Optional.empty(), registry.ofOwner("u1"));
        assertEquals(Optional.empty(), registry.ofPlayer(b));
        assertEquals(Optional.of(c2), registry.ofOwner("u2"));
    }

    @Test
    void theSpawnCellIsNeverAssigned() {
        assertThrows(IllegalArgumentException.class,
                () -> registry.assign("u3", a, new PlotCell("plots", 0, 0)));
    }

    @Test
    void cellAtDelegatesToTheGrid() {
        assertEquals(Optional.of(new PlotCell("plots", 1, -1)), registry.cellAt("plots", 141, -129));
    }
}
