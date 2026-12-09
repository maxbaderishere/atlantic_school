package dev.codingschool.api.plots;

import java.util.concurrent.CompletableFuture;

/**
 * Puts a plot back the way it was given out: the plot's default schematic replaces whatever stands
 * on it, from the bottom of the world to the top. Only the blocks: the marks of who placed them and
 * the entities are up to the caller.
 *
 * <p>Core offers this service in the {@code ServicesManager} when FastAsyncWorldEdit is on the server.
 * The blocks are set off the main thread, so a reset takes seconds without holding up the server.
 */
public interface PlotReset {

    /**
     * Starts the reset of the plot in this cell. Called on the main thread.
     *
     * @return completes, on any thread, once the blocks are in place; fails if they could not be set
     * @throws IllegalArgumentException for the spawn cell or a cell of another world
     */
    CompletableFuture<Void> reset(PlotCell cell);
}
