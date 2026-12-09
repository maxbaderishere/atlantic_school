package dev.codingschool.mcide.tasks;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.logging.Logger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

class TaskSchedulerTest {
    private static final Logger LOG = Logger.getLogger("test");

    /** Outcomes in the order they arrive: "name" for success, "name:code" for failure. */
    private final List<String> outcomes = new ArrayList<>();

    /** A task that needs {@code units} units of budget in total. */
    private static Task costing(int units) {
        return new Task() {
            private int left = units;

            @Override
            public boolean step(Budget budget) {
                int spend = Math.min(left, budget.remaining());
                budget.spend(Math.max(1, spend));
                left -= spend;
                return left <= 0;
            }

            @Override
            public JsonObject result() {
                return new JsonObject();
            }
        };
    }

    private Job job(String owner, String name, Job.Starter starter) {
        return new Job(owner, starter, new Job.Completion() {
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

    private Job job(String owner, String name, int units) {
        return job(owner, name, () -> costing(units));
    }

    @Test
    void runsOneOwnersJobsInOrder() {
        TaskScheduler scheduler = new TaskScheduler(8, 100, 100, LOG);
        scheduler.submit(job("a", "a1", 1));
        scheduler.submit(job("a", "a2", 1));
        scheduler.submit(job("a", "a3", 1));

        scheduler.tick();

        assertEquals(List.of("a1", "a2", "a3"), outcomes);
        assertEquals(0, scheduler.size("a"));
    }

    @Test
    void nothingRunsBeforeTheTick() {
        TaskScheduler scheduler = new TaskScheduler(8, 100, 100, LOG);
        scheduler.submit(job("a", "a1", 1));

        assertTrue(outcomes.isEmpty());
        assertEquals(1, scheduler.size("a"));
    }

    @Test
    void ownersTakeTurnsSoABigTaskDoesNotBlockOthers() {
        // Tick budget 4, turn 2: A's 6-unit task gets 2 units, then B's turn finishes B
        TaskScheduler scheduler = new TaskScheduler(8, 4, 2, LOG);
        scheduler.submit(job("a", "big", 6));
        scheduler.submit(job("b", "small", 2));

        scheduler.tick();
        assertEquals(List.of("small"), outcomes);

        scheduler.tick();
        assertEquals(List.of("small", "big"), outcomes);
    }

    @Test
    void lineOrderCarriesOverToTheNextTick() {
        // One unit per tick: the owners alternate across ticks
        TaskScheduler scheduler = new TaskScheduler(8, 1, 1, LOG);
        scheduler.submit(job("a", "a1", 1));
        scheduler.submit(job("a", "a2", 1));
        scheduler.submit(job("b", "b1", 1));
        scheduler.submit(job("b", "b2", 1));

        for (int i = 0; i < 4; i++) {
            scheduler.tick();
        }

        assertEquals(List.of("a1", "b1", "a2", "b2"), outcomes);
    }

    @Test
    void tickStopsAtItsBudget() {
        TaskScheduler scheduler = new TaskScheduler(8, 3, 3, LOG);
        for (int i = 1; i <= 5; i++) {
            scheduler.submit(job("a", "a" + i, 1));
        }

        scheduler.tick();

        assertEquals(List.of("a1", "a2", "a3"), outcomes);
        assertEquals(2, scheduler.size("a"));
    }

    @Test
    void refusesJobsPastTheQueueLimitAndFreesPlacesWhenDone() {
        TaskScheduler scheduler = new TaskScheduler(2, 100, 100, LOG);
        assertTrue(scheduler.submit(job("a", "a1", 1)));
        assertTrue(scheduler.submit(job("a", "a2", 1)));
        assertFalse(scheduler.submit(job("a", "a3", 1)));
        assertTrue(scheduler.submit(job("b", "b1", 1)), "the limit is per owner");

        scheduler.tick();

        assertEquals(0, scheduler.size("a"));
        assertTrue(scheduler.submit(job("a", "a4", 1)));
    }

    @Test
    void theApisOwnQueueHasNoLimit() {
        TaskScheduler scheduler = new TaskScheduler(2, 100, 100, LOG);
        for (int n = 1; n <= 5; n++) {
            assertTrue(scheduler.submit(job(Request.API_OWNER, "api" + n, 1)));
        }

        assertEquals(5, scheduler.size(Request.API_OWNER));
        assertTrue(scheduler.submit(job("a", "a1", 1)));
        assertTrue(scheduler.submit(job("a", "a2", 1)));
        assertFalse(scheduler.submit(job("a", "a3", 1)));
    }

    @Test
    void startsATaskOnlyWhenItReachesTheHeadOfTheQueue() {
        TaskScheduler scheduler = new TaskScheduler(8, 1, 1, LOG);
        AtomicInteger starts = new AtomicInteger();
        scheduler.submit(job("a", "a1", () -> {
            starts.incrementAndGet();
            return costing(1);
        }));
        scheduler.submit(job("a", "a2", () -> {
            starts.incrementAndGet();
            return costing(1);
        }));

        scheduler.tick();

        assertEquals(1, starts.get());
    }

    @Test
    void reportsRefusedAndBrokenTasksAndGoesOn() {
        TaskScheduler scheduler = new TaskScheduler(8, 100, 100, LOG);
        scheduler.submit(job("a", "refused", () -> {
            throw new ActionException(ErrorCode.UNKNOWN_BLOCK, "nope");
        }));
        scheduler.submit(job("a", "broken", () -> {
            throw new IllegalStateException("bug");
        }));
        scheduler.submit(job("a", "fine", 1));

        scheduler.tick();

        assertEquals(List.of("refused:unknown_block", "broken:internal_error", "fine"), outcomes);
        assertEquals(0, scheduler.size("a"));
    }

    @Test
    void reportsATaskFailingMidway() {
        TaskScheduler scheduler = new TaskScheduler(8, 100, 100, LOG);
        scheduler.submit(job("a", "midway", () -> new Task() {
            @Override
            public boolean step(Budget budget) throws ActionException {
                budget.spend(1);
                throw new ActionException(ErrorCode.OUT_OF_WORLD, "too high");
            }

            @Override
            public JsonObject result() {
                return new JsonObject();
            }
        }));

        scheduler.tick();

        assertEquals(List.of("midway:out_of_world"), outcomes);
    }

    @Test
    @Timeout(value = 5, unit = TimeUnit.SECONDS)
    void endsTheTickEvenIfATaskSpendsNothing() {
        TaskScheduler scheduler = new TaskScheduler(8, 100, 10, LOG);
        scheduler.submit(job("a", "lazy", () -> new Task() {
            @Override
            public boolean step(Budget budget) {
                return false;  // breaks the contract: no progress, no budget spent
            }

            @Override
            public JsonObject result() {
                return new JsonObject();
            }
        }));

        scheduler.tick();

        assertEquals(1, scheduler.size("a"));
    }

    @Test
    void cancelAllFailsEveryQueuedJob() {
        TaskScheduler scheduler = new TaskScheduler(8, 1, 1, LOG);
        scheduler.submit(job("a", "a1", 5));
        scheduler.tick();  // a1 is started and unfinished
        scheduler.submit(job("b", "b1", 1));

        scheduler.cancelAll(ErrorCode.INTERNAL_ERROR, "shutting down");

        assertEquals(List.of("a1:internal_error", "b1:internal_error"), outcomes);
        assertEquals(0, scheduler.size("a"));
        assertEquals(0, scheduler.size("b"));
    }

    @Test
    void cancelFailsOneOwnersJobsAndLeavesTheOthers() {
        TaskScheduler scheduler = new TaskScheduler(8, 1, 1, LOG);
        scheduler.submit(job("a", "a1", 5));
        scheduler.submit(job("b", "b1", 2));
        scheduler.tick();  // a1 is started and unfinished
        scheduler.submit(job("a", "a2", 1));  // still incoming

        scheduler.cancel("a", ErrorCode.PLOT_RESET, "plot reset");

        assertEquals(List.of("a1:plot_reset", "a2:plot_reset"), outcomes);
        assertEquals(0, scheduler.size("a"));
        scheduler.tick();
        scheduler.tick();
        assertEquals(List.of("a1:plot_reset", "a2:plot_reset", "b1"), outcomes);
    }

    @Test
    void cancelOfAnOwnerWithoutJobsChangesNothing() {
        TaskScheduler scheduler = new TaskScheduler(8, 100, 100, LOG);
        scheduler.submit(job("b", "b1", 1));

        scheduler.cancel("a", ErrorCode.PLOT_RESET, "plot reset");
        scheduler.tick();

        assertEquals(List.of("b1"), outcomes);
    }

    @Test
    void aNewJobOfACancelledOwnerRunsAgain() {
        TaskScheduler scheduler = new TaskScheduler(8, 100, 100, LOG);
        scheduler.submit(job("a", "a1", 1));
        scheduler.cancel("a", ErrorCode.PLOT_RESET, "plot reset");
        scheduler.submit(job("a", "a2", 1));

        scheduler.tick();

        assertEquals(List.of("a1:plot_reset", "a2"), outcomes);
    }
}
