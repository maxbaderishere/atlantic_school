package dev.codingschool.mcide.workspace;

import java.util.Optional;

/** The whole world, with world coordinates as they are: what every user gets until plots exist. */
public enum WholeWorld implements Workspace {
    INSTANCE;

    @Override
    public Optional<String> world() {
        return Optional.empty();
    }

    @Override
    public int originX() {
        return 0;
    }

    @Override
    public int originY() {
        return 0;
    }

    @Override
    public int originZ() {
        return 0;
    }

    @Override
    public boolean contains(int worldX, int worldZ) {
        return true;
    }
}
