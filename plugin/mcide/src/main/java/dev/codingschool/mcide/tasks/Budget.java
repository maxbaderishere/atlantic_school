package dev.codingschool.mcide.tasks;

/**
 * Work a task may still do in this tick, in units: one unit per block a task reads or changes,
 * one unit for an action without blocks. Used on the server main thread only.
 */
public final class Budget {
    private final int limit;
    private int used;

    /** @param limit units available; zero or less means the budget is already exhausted */
    public Budget(int limit) {
        this.limit = limit;
    }

    /** Units left; zero once exhausted. */
    public int remaining() {
        return Math.max(0, limit - used);
    }

    public boolean exhausted() {
        return used >= limit;
    }

    /** Uses {@code units}; may go past the limit, then the budget is just exhausted. */
    public void spend(int units) {
        if (units < 0) {
            throw new IllegalArgumentException("units must not be negative: " + units);
        }
        used += units;
    }

    /** Units used so far. */
    public int used() {
        return used;
    }
}
