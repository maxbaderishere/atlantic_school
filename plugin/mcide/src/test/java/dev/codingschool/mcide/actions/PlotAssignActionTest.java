package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.plot.PlotAssignAction;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.testing.FakePlots;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.bukkit.Location;
import org.bukkit.World;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** {@code plot.assign} against a mocked server and a fake plot registry. */
class PlotAssignActionTest {
    private static final Instant NOW = Instant.parse("2026-12-07T10:00:00Z");

    private ServerMock server;
    private World world;
    private final FakePlots plots = new FakePlots();
    private final List<AuditEntry> audit = new ArrayList<>();
    private final PlotAssignAction action = new PlotAssignAction(plots, audit::add, Clock.fixed(NOW, ZoneOffset.UTC));

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
        server.addSimpleWorld("plots");
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private static JsonObject run(Action action, Call call) throws ActionException {
        Task task = action.start(call);
        while (!task.step(new Budget(1_000_000))) {
            // a big budget finishes any task in one step; the loop is only a guard
        }
        return task.result();
    }

    private static Call assign(String owner, UUID player, int gx, int gz) {
        return Calls.call("{\"owner\": \"" + owner + "\", \"uuid\": \"" + player + "\", \"world\": \"plots\", \"gx\": "
                + gx + ", \"gz\": " + gz + "}", Request.API_OWNER, WholeWorld.INSTANCE, BlockMarker.NONE);
    }

    @Test
    void assignsThePlotAndRecordsIt() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");

        assertEquals(new JsonObject(), run(action, assign("u1", steve.getUniqueId(), 1, 0)));

        PlotCell cell = new PlotCell("plots", 1, 0);
        assertEquals(Optional.of(cell), plots.ofOwner("u1"));
        assertEquals(Optional.of(cell), plots.ofPlayer(steve.getUniqueId()));
        assertEquals(List.of(new AuditEntry(NOW, McIdeAudit.SOURCE, AuditEntry.Party.API, "plot.assign",
                new AuditEntry.Party(steve.getUniqueId().toString(), "Steve"),
                Map.of("owner", "u1", "world", "plots", "gx", "1", "gz", "0"))), audit);
    }

    @Test
    void doesNotMoveThePlayer() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.teleport(new Location(world, 0.5, 10, 0.5));

        run(action, assign("u1", steve.getUniqueId(), 1, 0));
        run(action, assign("u1", steve.getUniqueId(), 1, 0));

        assertEquals("world", steve.getWorld().getName());
        assertEquals(0.5, steve.getLocation().getX());
        assertEquals(0.5, steve.getLocation().getZ());
        assertEquals(1, audit.size());
    }

    @Test
    void refusesABadUuid() {
        Call call = Calls.call("{\"owner\": \"u1\", \"uuid\": \"nope\", \"world\": \"plots\", \"gx\": 1, \"gz\": 0}",
                Request.API_OWNER, WholeWorld.INSTANCE, BlockMarker.NONE);

        ActionException error = assertThrows(ActionException.class, () -> run(action, call));

        assertEquals(ErrorCode.BAD_REQUEST, error.code());
        assertEquals(Optional.empty(), plots.ofOwner("u1"));
    }

    @Test
    void onlyTheApiItselfAssignsPlots() {
        UUID player = new UUID(0, 1);
        Call call = Calls.call("{\"owner\": \"u1\", \"uuid\": \"" + player + "\", \"world\": \"plots\", \"gx\": 1, \"gz\": 0}",
                "u1", WholeWorld.INSTANCE, BlockMarker.NONE);

        ActionException error = assertThrows(ActionException.class, () -> run(action, call));

        assertEquals(ErrorCode.BAD_REQUEST, error.code());
        assertEquals(Optional.empty(), plots.ofOwner("u1"));
        assertTrue(audit.isEmpty());
    }

    @Test
    void theSpawnCellIsNeverAssigned() {
        PlayerMock steve = server.addPlayer("Steve");

        ActionException error = assertThrows(ActionException.class, () -> run(action, assign("u1", steve.getUniqueId(), 0, 0)));

        assertEquals(ErrorCode.BAD_REQUEST, error.code());
        assertEquals(Optional.empty(), plots.ofPlayer(steve.getUniqueId()));
        assertTrue(audit.isEmpty());
        assertEquals("world", steve.getWorld().getName());
    }

    @Test
    void aPlayerWhoIsNotOnlineGetsThePlot() throws ActionException {
        UUID offline = new UUID(0, 9);

        JsonObject result = run(action, assign("u9", offline, 2, -1));

        assertEquals(new JsonObject(), result);
        assertEquals(Optional.of(new PlotCell("plots", 2, -1)), plots.ofPlayer(offline));
        assertEquals(1, audit.size());
        assertEquals(new AuditEntry.Party(offline.toString(), offline.toString()), audit.get(0).target());
    }
}
