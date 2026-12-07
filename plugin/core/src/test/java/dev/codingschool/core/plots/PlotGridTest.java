package dev.codingschool.core.plots;

import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.core.plots.PlotGrid.Part;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PlotGridTest {

    @Test
    void constantsMatchTheGeometry() {
        assertEquals(135, PlotGrid.STEP);
        assertEquals(6, PlotGrid.OFFSET);
        assertEquals(70, PlotGrid.SPAWN_X);
        assertEquals(70, PlotGrid.SPAWN_Z);
        assertEquals(65, PlotGrid.SPAWN_Y);
        assertEquals(65, PlotGrid.FLOOR_Y);
    }

    @Test
    void boundsStartAtTheGridOffset() {
        assertEquals(new PlotBounds("plots", 6, 6, 128, 65), PlotGrid.bounds(new PlotCell("plots", 0, 0)));
        assertEquals(new PlotBounds("plots", 141, -129, 128, 65),PlotGrid.bounds(new PlotCell("plots", 1, -1)));
        assertEquals(new PlotBounds("plots", -129, 6, 128, 65),PlotGrid.bounds(new PlotCell("plots", -1, 0)));
    }

    @Test
    void partAtTellsRoadBorderAndPlot() {
        assertEquals(Part.ROAD, PlotGrid.partAt(0, 70));
        assertEquals(Part.ROAD, PlotGrid.partAt(4, 70));
        assertEquals(Part.BORDER, PlotGrid.partAt(5, 70));
        assertEquals(Part.PLOT, PlotGrid.partAt(6, 70));
        assertEquals(Part.PLOT, PlotGrid.partAt(133, 70));
        assertEquals(Part.BORDER, PlotGrid.partAt(134, 70));
        assertEquals(Part.ROAD, PlotGrid.partAt(135, 70));
        assertEquals(Part.BORDER, PlotGrid.partAt(-1, 70));
        assertEquals(Part.PLOT, PlotGrid.partAt(-2, 70));
        assertEquals(Part.BORDER, PlotGrid.partAt(-130, 70));
        assertEquals(Part.ROAD, PlotGrid.partAt(-131, 70));
        assertEquals(Part.BORDER, PlotGrid.partAt(5, 5));
        assertEquals(Part.ROAD, PlotGrid.partAt(5, 0));
    }

    @Test
    void cellAtFindsThePlotOfAColumn() {
        assertEquals(Optional.of(new PlotCell("plots", 0, 0)), PlotGrid.cellAt("plots", 6, 6));
        assertEquals(Optional.of(new PlotCell("plots", 0, 0)), PlotGrid.cellAt("plots", 133, 133));
        assertEquals(Optional.of(new PlotCell("plots", 1, -1)), PlotGrid.cellAt("plots", 141, -129));
        assertEquals(Optional.of(new PlotCell("plots", -1, 0)), PlotGrid.cellAt("plots", -129, 6));
        assertTrue(PlotGrid.cellAt("plots", 134, 6).isEmpty());
        assertTrue(PlotGrid.cellAt("world", 6, 6).isEmpty());
    }

    @Test
    void boundsAndCellAtAgreeOnEveryCorner() {
        for (int gx = -2; gx <= 2; gx++) {
            for (int gz = -2; gz <= 2; gz++) {
                PlotCell cell = new PlotCell("plots", gx, gz);
                PlotBounds b = PlotGrid.bounds(cell);
                int lastX = b.originX() + b.size() - 1;
                int lastZ = b.originZ() + b.size() - 1;
                assertEquals(Optional.of(cell), PlotGrid.cellAt("plots", b.originX(), b.originZ()));
                assertEquals(Optional.of(cell), PlotGrid.cellAt("plots", lastX, lastZ));
            }
        }
    }

    @Test
    void onlyTheCellAtTheOriginIsTheSpawn() {
        assertTrue(PlotGrid.isSpawn(new PlotCell("plots", 0, 0)));
        assertFalse(PlotGrid.isSpawn(new PlotCell("plots", 1, 0)));
    }
}
