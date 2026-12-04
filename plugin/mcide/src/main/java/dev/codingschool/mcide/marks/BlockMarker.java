package dev.codingschool.mcide.marks;

import org.bukkit.block.Block;

/** Updates the mark of a block that a request's code has just changed. */
@FunctionalInterface
public interface BlockMarker {

    /** Marks nothing: for requests that change no blocks, and for tests. */
    BlockMarker NONE = block -> { };

    /** Called after the code changed the block; air loses its mark. */
    void changed(Block block);
}
