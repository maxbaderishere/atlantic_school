package dev.codingschool.mcide.marks;

import dev.codingschool.api.blocks.BlockOwners;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.bukkit.Chunk;
import org.bukkit.Server;
import org.bukkit.World;
import org.bukkit.block.Block;

/**
 * The marks of who placed which block, by code or by hand.
 *
 * <p>The marks of a chunk are read from its {@link ChunkStorage} the first time they are needed and
 * kept in memory while the chunk is loaded; they are written back when the chunk unloads, when the
 * world saves, every few minutes ({@link #saveChanged()}) and when the plugin stops
 * ({@link BlockMarksListener}, {@link #saveAll()}). A big fill thus changes memory, not the chunk's
 * data, block by block. Main thread only.
 */
public final class BlockMarks implements BlockOwners, BlockMarkers {
    private final Server server;
    private final ChunkStorage storage;
    private final Logger log;
    private final Map<ChunkKey, ChunkMarks> loaded = new HashMap<>();

    BlockMarks(Server server, ChunkStorage storage, Logger log) {
        this.server = server;
        this.storage = storage;
        this.log = log;
    }

    /** Marks kept in the chunks' own data under {@code key}. */
    public static BlockMarks inChunks(Server server, org.bukkit.NamespacedKey key, Logger log) {
        return new BlockMarks(server, new PdcChunkStorage(key), log);
    }

    private record ChunkKey(UUID world, int x, int z) {
        static ChunkKey of(Chunk chunk) {
            return new ChunkKey(chunk.getWorld().getUID(), chunk.getX(), chunk.getZ());
        }
    }

    @Override
    public Optional<UUID> placedBy(Block block) {
        return Optional.ofNullable(marks(block).get(block.getX(), block.getY(), block.getZ()));
    }

    @Override
    public void markPlaced(Block block, UUID player) {
        set(block, player);
    }

    /** Removes the block's mark: it was broken, burnt or blown up. */
    public void clear(Block block) {
        set(block, null);
    }

    /**
     * Removes the marks of every block in the columns from {@code (minX, minZ)} to {@code (maxX, maxZ)}
     * of the world, at any height: the blocks there are not what anyone placed any more, for example
     * after a plot reset. Loads the chunks of the area.
     */
    public void clearArea(World world, int minX, int minZ, int maxX, int maxZ) {
        for (int cx = minX >> 4; cx <= maxX >> 4; cx++) {
            for (int cz = minZ >> 4; cz <= maxZ >> 4; cz++) {
                Chunk chunk = world.getChunkAt(cx, cz);
                ChunkMarks marks = loaded.computeIfAbsent(ChunkKey.of(chunk), key -> read(chunk));
                int fromX = Math.max(minX, cx << 4) & 15;
                int toX = Math.min(maxX, (cx << 4) + 15) & 15;
                int fromZ = Math.max(minZ, cz << 4) & 15;
                int toZ = Math.min(maxZ, (cz << 4) + 15) & 15;
                marks.clearColumns(fromX, fromZ, toX, toZ);
            }
        }
    }

    private void set(Block block, UUID owner) {
        marks(block).set(block.getX(), block.getY(), block.getZ(), owner);
    }

    /**
     * The marker of a request's code: a changed block becomes the player's, or loses its mark if it
     * is air now. A request without a player, or whose player cannot be found, unmarks the blocks
     * it changes: they are no longer what their owner placed.
     */
    @Override
    public BlockMarker forPlayer(String player) {
        UUID owner = player == null ? null : PlayerIds.resolve(server, player);
        return block -> set(block, owner == null || block.getType().isAir() ? null : owner);
    }

    private ChunkMarks marks(Block block) {
        Chunk chunk = block.getChunk();
        return loaded.computeIfAbsent(ChunkKey.of(chunk), key -> read(chunk));
    }

    private ChunkMarks read(Chunk chunk) {
        byte[] data = storage.read(chunk);
        if (data == null) {
            return new ChunkMarks();
        }
        try {
            return ChunkMarks.decode(data);
        } catch (IllegalArgumentException e) {
            log.log(Level.WARNING, "Dropping unreadable block marks of chunk " + chunk.getX() + ","
                    + chunk.getZ() + " in " + chunk.getWorld().getName(), e);
            return new ChunkMarks();
        }
    }

    /** Writes the chunk's marks if they changed and forgets them: the chunk is unloading. */
    void unload(Chunk chunk) {
        ChunkMarks marks = loaded.remove(ChunkKey.of(chunk));
        if (marks != null) {
            write(chunk, marks);
        }
    }

    /** Writes the changed marks of the world's loaded chunks: the world is saving. */
    void save(World world) {
        for (Map.Entry<ChunkKey, ChunkMarks> entry : loaded.entrySet()) {
            ChunkKey key = entry.getKey();
            if (key.world().equals(world.getUID())) {
                write(world.getChunkAt(key.x(), key.z()), entry.getValue());
            }
        }
    }

    /**
     * Writes the changed marks of all loaded chunks into the chunks' data, which the server saves
     * with the chunks. Paper's autosave writes chunks bit by bit without a {@code WorldSaveEvent},
     * so this runs every few minutes too: a crash loses only the marks since then.
     */
    public void saveChanged() {
        for (Map.Entry<ChunkKey, ChunkMarks> entry : loaded.entrySet()) {
            World world = server.getWorld(entry.getKey().world());
            if (world != null) {
                write(world.getChunkAt(entry.getKey().x(), entry.getKey().z()), entry.getValue());
            }
        }
    }

    /** Writes all changed marks and forgets them: the plugin stops. */
    public void saveAll() {
        saveChanged();
        loaded.clear();
    }

    private void write(Chunk chunk, ChunkMarks marks) {
        if (marks.dirty()) {
            storage.write(chunk, marks.encode());
            marks.saved();
        }
    }
}
