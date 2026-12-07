package dev.codingschool.api.plots;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class PlotBoundsTest {

    @Test
    void containsExactlyItsSquareInItsWorld() {
        PlotBounds bounds = new PlotBounds("plots", 6, 6, 128, 65);

        assertTrue(bounds.contains("plots", 6, 6));
        assertTrue(bounds.contains("plots", 133, 133));
        assertFalse(bounds.contains("plots", 5, 6));
        assertFalse(bounds.contains("plots", 134, 6));
        assertFalse(bounds.contains("world", 6, 6));
    }

    @Test
    void aCellAndBoundsNeedAWorld() {
        assertThrows(IllegalArgumentException.class, () -> new PlotCell("", 0, 0));
        assertThrows(IllegalArgumentException.class, () -> new PlotBounds("", 0, 0, 1, 0));
        assertThrows(IllegalArgumentException.class, () -> new PlotBounds("plots", 0, 0, 0, 0));
    }

    @Test
    void theCentreAndTheFloorOfAPlot() {
        PlotBounds bounds = new PlotBounds("plots", 141, 6, 128, 65);

        assertEquals(205, bounds.centerX());
        assertEquals(70, bounds.centerZ());
        assertEquals(65, bounds.floorY());
    }
}
