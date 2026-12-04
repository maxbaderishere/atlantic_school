package dev.codingschool.mcide.marks;

import org.bukkit.Chunk;
import org.bukkit.NamespacedKey;
import org.bukkit.persistence.PersistentDataType;

/** Keeps the marks in the chunk's own data (PDC), so they are saved with the world and move with it. */
final class PdcChunkStorage implements ChunkStorage {
    private final NamespacedKey key;

    PdcChunkStorage(NamespacedKey key) {
        this.key = key;
    }

    @Override
    public byte[] read(Chunk chunk) {
        return chunk.getPersistentDataContainer().get(key, PersistentDataType.BYTE_ARRAY);
    }

    @Override
    public void write(Chunk chunk, byte[] data) {
        if (data == null) {
            chunk.getPersistentDataContainer().remove(key);
        } else {
            chunk.getPersistentDataContainer().set(key, PersistentDataType.BYTE_ARRAY, data);
        }
    }
}
