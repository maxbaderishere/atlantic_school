package dev.codingschool.mcide.tasks;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.protocol.ActionException;

/**
 * Work of one request, run on the server main thread by {@link TaskScheduler}. A small task finishes
 * in one {@link #step}; a large one, such as a big {@code world.fill}, does part of its work per step
 * and continues in the next turn, so it never holds up the tick.
 */
public interface Task {

    /**
     * Does as much work as the budget allows. Must spend at least one unit per call, and when it
     * returns false (not finished) it must have exhausted the budget. The one exception is a task
     * that waits for work done off the main thread, such as {@code plot.reset} waiting for Core's
     * paste: it spends one unit per call and returns false until that work is done.
     *
     * @return true when the task has finished; {@link #result()} is then ready
     * @throws ActionException if the request cannot be carried out
     */
    boolean step(Budget budget) throws ActionException;

    /** The {@code data} of the response; called once, after {@link #step} returned true. */
    JsonObject result();

    /** Work done at once, in a single step costing one unit. */
    @FunctionalInterface
    interface Work {
        JsonObject run() throws ActionException;
    }

    /** A task that does {@code work} in one step for one unit: most actions are like this. */
    static Task instant(Work work) {
        return new Task() {
            private JsonObject result;

            @Override
            public boolean step(Budget budget) throws ActionException {
                budget.spend(1);
                result = work.run();
                return true;
            }

            @Override
            public JsonObject result() {
                return result;
            }
        };
    }
}
