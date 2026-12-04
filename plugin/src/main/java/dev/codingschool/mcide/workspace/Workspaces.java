package dev.codingschool.mcide.workspace;

/** Finds the workspace of a user; called on the main thread when the user's request starts. */
@FunctionalInterface
public interface Workspaces {

    Workspace forOwner(String owner);

    /** Everyone works in the whole world: the setup until plots exist. */
    static Workspaces wholeWorld() {
        return owner -> WholeWorld.INSTANCE;
    }
}
