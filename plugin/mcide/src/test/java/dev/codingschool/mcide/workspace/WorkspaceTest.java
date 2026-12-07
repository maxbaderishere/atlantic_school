package dev.codingschool.mcide.workspace;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.testing.FakePlots;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class WorkspaceTest {

    @Test
    void wholeWorldKeepsCoordinates() throws ActionException {
        BlockPos pos = new BlockPos(-30_000, 70, 12_345);

        assertEquals(pos, WholeWorld.INSTANCE.toWorld(pos));
        assertEquals(pos, WholeWorld.INSTANCE.toLocal(pos));
    }

    @Test
    void everyoneGetsTheWholeWorldForNow() throws ActionException {
        assertEquals(WholeWorld.INSTANCE, Workspaces.wholeWorld().forPlot(null));
    }

    @Test
    void areaOfPlotBounds() {
        assertEquals(new Area("plots", 6, 6, 128, 128, 70, 65, 70), Area.of(new PlotBounds("plots", 6, 6, 128, 65)));
    }

    @Test
    void aRequestsPlotIsItsWorkspace() throws ActionException {
        Workspaces workspaces = Workspaces.of(new FakePlots());

        assertEquals(new Area("plots", 141, -129, 128, 128, 205, 65, -65), workspaces.forPlot(new PlotCell("plots", 1, -1)));
        assertEquals(WholeWorld.INSTANCE, workspaces.forPlot(null));
    }

    @Test
    void theSpawnCellIsNobodysWorkspace() {
        Workspaces workspaces = Workspaces.of(new FakePlots());

        ActionException error = assertThrows(ActionException.class,
                () -> workspaces.forPlot(new PlotCell("plots", 0, 0)));
        assertEquals(ErrorCode.BAD_REQUEST, error.code());
    }

    @Test
    void aPlayerSeesTheirPlotOrTheWholeWorld() {
        FakePlots plots = new FakePlots();
        plots.assign("u1", new UUID(0, 1), new PlotCell("plots", 1, 0));
        PlayerWorkspaces workspaces = PlayerWorkspaces.of(plots);

        assertEquals(new Area("plots", 141, 6, 128, 128, 205, 65, 70), workspaces.forPlayer(new UUID(0, 1)));
        assertEquals(WholeWorld.INSTANCE, workspaces.forPlayer(new UUID(0, 2)));
    }

    @Test
    void aPlotCountsFromItsCentreAboveTheGrass() throws ActionException {
        Area plot = Area.of(new FakePlots().bounds(new PlotCell("plots", 1, 0)));

        assertEquals(new BlockPos(205, 65, 70), plot.toWorld(new BlockPos(0, 0, 0)));
        assertEquals(new BlockPos(141, 64, 6), plot.toWorld(new BlockPos(-64, -1, -64)));
        assertEquals(new BlockPos(268, 319, 133), plot.toWorld(new BlockPos(63, 254, 63)));
        for (BlockPos outside : new BlockPos[] {new BlockPos(64, 0, 0), new BlockPos(-65, 0, 0)}) {
            ActionException error = assertThrows(ActionException.class, () -> plot.toWorld(outside));
            assertEquals(ErrorCode.OUT_OF_WORKSPACE, error.code());
        }
    }

    @Test
    void areaShiftsLocalCoordinatesByItsOrigin() throws ActionException {
        // Plot (1, -1) of a 128 grid
        Area plot = new Area("world", 128, -128, 128, 128);

        assertEquals(new BlockPos(128, 64, -128), plot.toWorld(new BlockPos(0, 64, 0)));
        assertEquals(new BlockPos(255, -10, -1), plot.toWorld(new BlockPos(127, -10, 127)));
    }

    @Test
    void areaRefusesBlocksOutside() {
        Area plot = new Area("world", 0, 0, 128, 128);

        for (BlockPos outside : new BlockPos[] {
                new BlockPos(-1, 0, 0), new BlockPos(128, 0, 0), new BlockPos(0, 0, 128)}) {
            ActionException error = assertThrows(ActionException.class, () -> plot.toWorld(outside));
            assertEquals(ErrorCode.OUT_OF_WORKSPACE, error.code());
        }
    }

    @Test
    void toLocalUndoesToWorld() throws ActionException {
        Area plot = new Area("world", -256, 384, 128, 128);
        BlockPos local = new BlockPos(5, 100, 17);

        assertEquals(local, plot.toLocal(plot.toWorld(local)));
    }

    @Test
    void exactPositionsAreShiftedAndChecked() throws ActionException {
        Area plot = new Area("world", 128, 0, 128, 128);

        assertEquals(new Vec3(138.5, 70.0, 0.25), plot.toWorld(new Vec3(10.5, 70.0, 0.25)));
        assertEquals(new Vec3(10.5, 70.0, 0.25), plot.toLocal(new Vec3(138.5, 70.0, 0.25)));
        assertThrows(ActionException.class, () -> plot.toWorld(new Vec3(-0.5, 70.0, 0.0)));
    }

    @Test
    void areaMustHaveASize() {
        assertThrows(IllegalArgumentException.class, () -> new Area("world", 0, 0, 0, 128));
    }

    @Test
    void areaKnowsItsWorldAndTheWholeWorldAnyWorld() {
        assertEquals(Optional.of("plots"), new Area("plots", 0, 0, 128, 128).world());
        assertEquals(Optional.empty(), WholeWorld.INSTANCE.world());
        assertThrows(IllegalArgumentException.class, () -> new Area(" ", 0, 0, 1, 1));
    }

    @Test
    void aFiveNumberAreaCountsFromItsCorner() {
        assertEquals(new Area("world", 128, -128, 128, 128, 128, 0, -128), new Area("world", 128, -128, 128, 128));
        assertEquals(0, new Area("world", 128, -128, 128, 128).originY());
    }

    @Test
    void areaShiftsHeightAndCountsFromItsOrigin() throws ActionException {
        Area plot = new Area("plots", 141, 6, 128, 128, 205, 65, 70);
        assertEquals(new BlockPos(205, 65, 70), plot.toWorld(new BlockPos(0, 0, 0)));
        assertEquals(new BlockPos(141, 64, 6), plot.toWorld(new BlockPos(-64, -1, -64)));
        assertEquals(new BlockPos(268, 319, 133), plot.toWorld(new BlockPos(63, 254, 63)));
        assertEquals(new BlockPos(-64, -1, -64), plot.toLocal(new BlockPos(141, 64, 6)));
        for (BlockPos out : new BlockPos[] {
                new BlockPos(-65, 0, 0), new BlockPos(64, 0, 0), new BlockPos(0, 0, -65), new BlockPos(0, 0, 64)}) {
            ActionException e = assertThrows(ActionException.class, () -> plot.toWorld(out));
            assertEquals(ErrorCode.OUT_OF_WORKSPACE, e.code());
        }
    }

    @Test
    void exactPositionsAreShiftedInHeightToo() throws ActionException {
        Area plot = new Area("plots", 141, 6, 128, 128, 205, 65, 70);
        assertEquals(new Vec3(205.5, 65.0, 69.5), plot.toWorld(new Vec3(0.5, 0.0, -0.5)));
        assertEquals(new Vec3(0.5, 0.0, -0.5), plot.toLocal(new Vec3(205.5, 65.0, 69.5)));
        assertThrows(ActionException.class, () -> plot.toWorld(new Vec3(64.0, 0.0, 0.0)));
    }

    @Test
    void wholeWorldKeepsExactPositionsAndHeight() throws ActionException {
        assertEquals(0, WholeWorld.INSTANCE.originY());
        Vec3 pos = new Vec3(-30_000.5, -64.0, 12_345.25);
        assertEquals(pos, WholeWorld.INSTANCE.toWorld(pos));
        assertEquals(pos, WholeWorld.INSTANCE.toLocal(pos));
    }
}
