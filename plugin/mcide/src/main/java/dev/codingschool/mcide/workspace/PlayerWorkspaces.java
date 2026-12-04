package dev.codingschool.mcide.workspace;

import java.util.UUID;

/**
 * Finds the workspace of a player in the game, for what the game shows them (the block inspector).
 *
 * <p>The counterpart of {@link Workspaces}, which is keyed by the API user. Once plots exist, one
 * plot registry implements both, so the game shows the coordinates the player's code uses.
 */
@FunctionalInterface
public interface PlayerWorkspaces {

    Workspace forPlayer(UUID player);

    /** Everyone sees world coordinates: the setup until plots exist. */
    static PlayerWorkspaces wholeWorld() {
        return player -> WholeWorld.INSTANCE;
    }
}
