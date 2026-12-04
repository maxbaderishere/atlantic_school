package dev.codingschool.mcide.marks;

import org.bukkit.Chunk;

/** Where the marks of a chunk are kept between loads of the chunk. */
interface ChunkStorage {

    /** The bytes stored for the chunk, or {@code null} if there are none. */
    byte[] read(Chunk chunk);

    /** Stores the bytes for the chunk; {@code null} removes them. */
    void write(Chunk chunk, byte[] data);
}
