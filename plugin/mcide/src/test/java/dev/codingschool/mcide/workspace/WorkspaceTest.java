package dev.codingschool.mcide.workspace;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class WorkspaceTest {

    @Test
    void wholeWorldKeepsCoordinates() throws ActionException {
        BlockPos pos = new BlockPos(-30_000, 70, 12_345);

        assertEquals(pos, WholeWorld.INSTANCE.toWorld(pos));
        assertEquals(pos, WholeWorld.INSTANCE.toLocal(pos));
    }

    @Test
    void everyoneGetsTheWholeWorldForNow() {
        assertEquals(WholeWorld.INSTANCE, Workspaces.wholeWorld().forOwner("42"));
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
