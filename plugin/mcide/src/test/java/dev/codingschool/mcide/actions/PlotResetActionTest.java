package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.PlotReset;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.plot.PlotResetAction;
import dev.codingschool.mcide.actions.world.entities.OwnedEntities;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Job;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.tasks.TaskScheduler;
import dev.codingschool.mcide.testing.FakePlots;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.logging.Logger;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.bukkit.inventory.ItemStack;
import org.bukkit.persistence.PersistentDataType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;

/** {@code plot.reset} against a mocked server, a fake plot registry and a reset whose paste the test finishes. */
class PlotResetActionTest {
    private static final Instant NOW = Instant.parse("2026-12-09T10:00:00Z");
    private static final Logger LOG = Logger.getLogger("test");
    /** The plot of cell (1, 0): x from 141 to 268, z from 6 to 133. */
    private static final PlotCell CELL = new PlotCell("plots", 1, 0);

    private ServerMock server;
    private World plotsWorld;
    private final FakePlots plots = new FakePlots();
    private final List<AuditEntry> audit = new ArrayList<>();
    private final List<String> outcomes = new ArrayList<>();
    private final List<PlotCell> resetCells = new ArrayList<>();
    private final List<String> clearedAreas = new ArrayList<>();
    private final CompletableFuture<Void> paste = new CompletableFuture<>();
    private final TaskScheduler scheduler = new TaskScheduler(8, 100, 100, LOG);
    private PlotReset reset = cell -> {
        resetCells.add(cell);
        return paste;
    };

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        server.addSimpleWorld("world");
        plotsWorld = server.addSimpleWorld("plots");
        server.addPlayer("Steve");
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private PlotResetAction action() {
        return new PlotResetAction(plots, () -> reset, scheduler,
                (world, minX, minZ, maxX, maxZ) -> clearedAreas.add(world.getName() + " " + minX + " " + minZ
                        + " " + maxX + " " + maxZ),
                audit::add, Clock.fixed(NOW, ZoneOffset.UTC), LOG);
    }

    private static Call resetCall(String owner, int gx, int gz) {
        return resetCall(owner, gx, gz, "Steve");
    }

    private static Call resetCall(String owner, int gx, int gz, String player) {
        return Calls.call("{\"world\": \"plots\", \"gx\": " + gx + ", \"gz\": " + gz
                        + ", \"player\": \"" + player + "\"}", owner,
                WholeWorld.INSTANCE, BlockMarker.NONE);
    }

    private Job studentJob(String owner, String name) {
        return new Job(owner, () -> Task.instant(JsonObject::new), new Job.Completion() {
            @Override
            public void succeeded(JsonObject data) {
                outcomes.add(name);
            }

            @Override
            public void failed(ErrorCode code, String message) {
                outcomes.add(name + ":" + code.wireName());
            }
        });
    }

    private Entity pig(double x, double z, String owner) {
        Entity pig = plotsWorld.spawnEntity(new Location(plotsWorld, x, 70, z), EntityType.PIG);
        if (owner != null) {
            pig.getPersistentDataContainer().set(OwnedEntities.OWNER, PersistentDataType.STRING, owner);
        }
        return pig;
    }

    @Test
    void waitsInAQueueOfItsOwn() {
        assertEquals("plot.reset:u1", action().queue("u1"));
    }

    @Test
    void cancelsTheStudentsRequestsAndStartsThePaste() throws ActionException {
        scheduler.submit(studentJob("u1", "mine"));
        scheduler.submit(studentJob("u2", "other"));

        action().start(resetCall("u1", 1, 0));

        assertEquals(List.of("mine:plot_reset"), outcomes);
        assertEquals(List.of(CELL), resetCells);
        scheduler.tick();
        assertEquals(List.of("mine:plot_reset", "other"), outcomes);
    }

    @Test
    void waitsForThePasteSpendingOneUnitAStep() throws ActionException {
        Task task = action().start(resetCall("u1", 1, 0));

        Budget budget = new Budget(100);
        assertFalse(task.step(budget));
        assertEquals(1, budget.used());
        assertTrue(clearedAreas.isEmpty());
        assertTrue(audit.isEmpty());

        paste.complete(null);
        assertTrue(task.step(new Budget(100)));
        assertEquals(new JsonObject(), task.result());
    }

    @Test
    void afterThePasteClearsTheMarksAndTheStudentsEntitiesOnThePlot() throws ActionException {
        Entity mine = pig(150.5, 20.5, "u1");
        Entity others = pig(151.5, 20.5, "u2");
        Entity wild = pig(152.5, 20.5, null);
        Entity mineElsewhere = pig(10.5, 20.5, "u1");  // the spawn cell, not this plot
        Entity item = plotsWorld.dropItem(new Location(plotsWorld, 160.5, 70, 30.5), new ItemStack(Material.DIRT));
        Task task = action().start(resetCall("u1", 1, 0));
        paste.complete(null);

        assertTrue(task.step(new Budget(100)));

        assertEquals(List.of("plots 141 6 268 133"), clearedAreas);
        assertFalse(mine.isValid());
        assertFalse(item.isValid());
        assertTrue(others.isValid());
        assertTrue(wild.isValid());
        assertTrue(mineElsewhere.isValid());
        assertEquals(List.of(new AuditEntry(NOW, McIdeAudit.SOURCE, AuditEntry.Party.API, "plot.reset", null,
                Map.of("owner", "u1", "world", "plots", "gx", "1", "gz", "0", "entities", "2"))), audit);
    }

    @Test
    void aFailedPasteIsAnInternalErrorAndCleansNothing() throws ActionException {
        Task task = action().start(resetCall("u1", 1, 0));
        paste.completeExceptionally(new IllegalStateException("FAWE broke"));

        ActionException error = assertThrows(ActionException.class, () -> task.step(new Budget(100)));

        assertEquals(ErrorCode.INTERNAL_ERROR, error.code());
        assertTrue(clearedAreas.isEmpty());
        assertTrue(audit.isEmpty());
    }

    @Test
    void withoutTheResetServiceRefusesAndCancelsNothing() {
        reset = null;
        scheduler.submit(studentJob("u1", "mine"));

        ActionException error = assertThrows(ActionException.class, () -> action().start(resetCall("u1", 1, 0)));

        assertEquals(ErrorCode.INTERNAL_ERROR, error.code());
        scheduler.tick();
        assertEquals(List.of("mine"), outcomes);
    }

    @Test
    void aStudentWhoIsNotInTheGameChangesNothing() {
        scheduler.submit(studentJob("u1", "mine"));

        ActionException error = assertThrows(ActionException.class,
                () -> action().start(resetCall("u1", 1, 0, "Alex")));

        assertEquals(ErrorCode.PLAYER_NOT_FOUND, error.code());
        assertTrue(resetCells.isEmpty());
        scheduler.tick();
        assertEquals(List.of("mine"), outcomes);
    }

    @Test
    void refusesTheApisOwnRequestAndTheSpawnCell() {
        ActionException api = assertThrows(ActionException.class,
                () -> action().start(resetCall(Request.API_OWNER, 1, 0)));
        ActionException spawn = assertThrows(ActionException.class, () -> action().start(resetCall("u1", 0, 0)));

        assertEquals(ErrorCode.BAD_REQUEST, api.code());
        assertEquals(ErrorCode.BAD_REQUEST, spawn.code());
        assertTrue(resetCells.isEmpty());
    }
}
