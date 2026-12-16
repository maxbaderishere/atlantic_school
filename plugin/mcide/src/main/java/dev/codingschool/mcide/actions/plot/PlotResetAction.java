package dev.codingschool.mcide.actions.plot;

import com.google.gson.JsonObject;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.PlotReset;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.player.Players;
import dev.codingschool.mcide.actions.world.entities.OwnedEntities;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.tasks.TaskScheduler;

import java.time.Clock;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.function.Supplier;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Item;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.util.BoundingBox;

/**
 * {@code plot.reset}: puts the student's plot back the way it was given out, for the "Clear plot"
 * button of the IDE. Sent by the API for the student ({@code owner}), with the plot's cell in the
 * arguments ({@code world}, {@code gx}, {@code gz}) from the API database, and the student's nick
 * ({@code player}): a student who is not in the game may not reset ({@code player_not_found}).
 *
 * <p>In order: the student's queued and running requests are cancelled ({@code plot_reset}), Core
 * pastes the default plot off the main thread ({@link PlotReset}), then, on the main thread, the
 * marks of who placed the blocks on the plot are removed, and so are the entities the student's
 * code spawned there and the items lying there. The request waits in a queue of its own, so it
 * neither waits behind the student's code nor cancels itself.
 */
public final class PlotResetAction implements Action {

    /** Removes the block marks of an area; {@code BlockMarks::clearArea} in the plugin. */
    @FunctionalInterface
    public interface MarksClearer {
        void clearArea(World world, int minX, int minZ, int maxX, int maxZ);
    }

    private static final String QUEUE_PREFIX = "plot.reset:";

    private final Plots plots;
    private final Supplier<PlotReset> reset;
    private final TaskScheduler scheduler;
    private final MarksClearer marks;
    private final AuditLog audit;
    private final Clock clock;
    private final Logger log;

    /**
     * @param plots     the plot registry of Core, for the plot's square
     * @param reset     Core's reset service, looked up on use; {@code null} without FastAsyncWorldEdit
     * @param scheduler the queues, to cancel the student's requests
     * @param marks     removes the block marks of the plot
     */
    public PlotResetAction(Plots plots, Supplier<PlotReset> reset, TaskScheduler scheduler, MarksClearer marks,
                           AuditLog audit, Clock clock, Logger log) {
        this.plots = plots;
        this.reset = reset;
        this.scheduler = scheduler;
        this.marks = marks;
        this.audit = audit;
        this.clock = clock;
        this.log = log;
    }

    @Override
    public String queue(String owner) {
        return QUEUE_PREFIX + owner;
    }

    @Override
    public Task start(Call call) throws ActionException {
        String owner = call.owner();
        if (Request.API_OWNER.equals(owner)) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "plot.reset is sent for a student: give their owner");
        }
        Args args = call.args();
        PlotCell cell = new PlotCell(args.getString("world"), args.getInt("gx"), args.getInt("gz"));
        if (plots.isSpawn(cell)) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "The spawn cell is nobody's plot");
        }
        World world = Bukkit.getWorld(cell.world());
        if (world == null) {
            throw new ActionException(ErrorCode.WORLD_NOT_FOUND, "No world named '" + cell.world() + "'");
        }
        PlotReset service = reset.get();
        if (service == null) {
            throw new ActionException(ErrorCode.INTERNAL_ERROR, "Plot reset is not available on this server");
        }
        // Before anything is cancelled or changed: the plot is cleared only while its student is in the game
        Players.find(args);
        scheduler.cancel(owner, ErrorCode.PLOT_RESET, "Your plot was reset: the commands sent before were cancelled");
        CompletableFuture<Void> pasting = service.reset(cell);
        return new Waiting(owner, cell, world, pasting);
    }

    /** Waits for the paste, then cleans up on the main thread. */
    private final class Waiting implements Task {
        private final String owner;
        private final PlotCell cell;
        private final World world;
        private final CompletableFuture<Void> pasting;

        Waiting(String owner, PlotCell cell, World world, CompletableFuture<Void> pasting) {
            this.owner = owner;
            this.cell = cell;
            this.world = world;
            this.pasting = pasting;
        }

        /**
         * One unit per step, also while waiting: the work is done off the main thread, so the task
         * does not take the turn's budget from other students (see {@link Task#step}).
         */
        @Override
        public boolean step(Budget budget) throws ActionException {
            budget.spend(1);
            if (!pasting.isDone()) {
                return false;
            }
            try {
                pasting.join();
            } catch (CompletionException e) {
                log.log(Level.SEVERE, "Plot reset of " + cell + " failed", e.getCause());
                throw new ActionException(ErrorCode.INTERNAL_ERROR, "The plot could not be reset");
            }
            PlotBounds bounds = plots.bounds(cell);
            int maxX = bounds.originX() + bounds.size() - 1;
            int maxZ = bounds.originZ() + bounds.size() - 1;
            marks.clearArea(world, bounds.originX(), bounds.originZ(), maxX, maxZ);
            int removed = removeEntities(bounds, maxX, maxZ);
            audit.record(new AuditEntry(clock.instant(), McIdeAudit.SOURCE, AuditEntry.Party.API, "plot.reset", null,
                    Map.of("owner", owner, "world", cell.world(), "gx", String.valueOf(cell.gx()),
                            "gz", String.valueOf(cell.gz()), "entities", String.valueOf(removed))));
            return true;
        }

        /** Removes the student's entities and the items lying on the plot; players stay. */
        private int removeEntities(PlotBounds bounds, int maxX, int maxZ) {
            BoundingBox box = new BoundingBox(bounds.originX(), world.getMinHeight(), bounds.originZ(),
                    maxX + 1, world.getMaxHeight(), maxZ + 1);
            int removed = 0;
            for (Entity entity : world.getNearbyEntities(box)) {
                String spawnedBy = entity.getPersistentDataContainer().get(OwnedEntities.OWNER, PersistentDataType.STRING);
                if (entity instanceof Item || owner.equals(spawnedBy)) {
                    entity.remove();
                    removed++;
                }
            }
            return removed;
        }

        @Override
        public JsonObject result() {
            return new JsonObject();
        }
    }
}
