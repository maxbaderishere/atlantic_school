package dev.codingschool.mcide.marks;

/** Finds the {@link BlockMarker} of a request by its player; called on the main thread. */
@FunctionalInterface
public interface BlockMarkers {

    /**
     * @param player the request's player (nick), or {@code null} for requests of the API itself
     */
    BlockMarker forPlayer(String player);

    /** Marks nothing: for tests that do not look at marks. */
    static BlockMarkers none() {
        return player -> BlockMarker.NONE;
    }
}
