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
        assertEquals(new Area("plots", 6, 6, 128, 128), Area.of(new PlotBounds("plots", 6, 6, 128, 65)));
    }

    @Test
    void aRequestsPlotIsItsWorkspace() throws ActionException {
        Workspaces workspaces = Workspaces.of(new FakePlots());

        assertEquals(new Area("plots", 141, -129, 128, 128), workspaces.forPlot(new PlotCell("plots", 1, -1)));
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

        assertEquals(new Area("plots", 141, 6, 128, 128), workspaces.forPlayer(new UUID(0, 1)));
        assertEquals(WholeWorld.INSTANCE, workspaces.forPlayer(new UUID(0, 2)));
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
}
