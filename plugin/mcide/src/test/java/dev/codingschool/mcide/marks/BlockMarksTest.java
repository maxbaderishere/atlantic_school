package dev.codingschool.mcide.marks;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.blocks.BlockOwners;
import dev.codingschool.mcide.McIdePlugin;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.logging.Logger;
import org.bukkit.Chunk;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.entity.EntityExplodeEvent;
import org.bukkit.event.world.ChunkUnloadEvent;
import org.bukkit.event.world.WorldSaveEvent;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** The block marks against a mocked server: the store, the listener and the service. */
class BlockMarksTest {
    private ServerMock server;
    private World world;
    private PlayerMock steve;
    private final MemoryStorage storage = new MemoryStorage();
    private BlockMarks marks;

    /** Chunk data kept in a map, so a test sees what was written and when. */
    private static final class MemoryStorage implements ChunkStorage {
        final Map<String, byte[]> chunks = new HashMap<>();
        int writes;

        private static String key(Chunk chunk) {
            return chunk.getWorld().getName() + ":" + chunk.getX() + "," + chunk.getZ();
        }

        @Override
        public byte[] read(Chunk chunk) {
            return chunks.get(key(chunk));
        }

        @Override
        public void write(Chunk chunk, byte[] data) {
            writes++;
            if (data == null) {
                chunks.remove(key(chunk));
            } else {
                chunks.put(key(chunk), data);
            }
        }
    }

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
        steve = server.addPlayer("Steve");
        marks = new BlockMarks(server, storage, Logger.getLogger("test"));
        server.getPluginManager().registerEvents(new BlockMarksListener(marks), MockBukkit.createMockPlugin());
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private Block stone(int x, int y, int z) {
        Block block = world.getBlockAt(x, y, z);
        block.setType(Material.STONE);
        return block;
    }

    @Test
    void clearAreaUnmarksTheColumnsAcrossChunksAndKeepsTheRest() {
        BlockMarker marker = marks.forPlayer("Steve");
        Block inFirstChunk = stone(6, 1, 6);
        Block inNextChunk = stone(20, 100, 40);
        Block west = stone(5, 10, 10);
        Block south = stone(10, 10, 42);
        for (Block block : new Block[] {inFirstChunk, inNextChunk, west, south}) {
            marker.changed(block);
        }

        marks.clearArea(world, 6, 6, 33, 41);

        assertEquals(Optional.empty(), marks.placedBy(inFirstChunk));
        assertEquals(Optional.empty(), marks.placedBy(inNextChunk));
        assertEquals(Optional.of(steve.getUniqueId()), marks.placedBy(west));
        assertEquals(Optional.of(steve.getUniqueId()), marks.placedBy(south));
    }

    @Test
    void theMarkerOfAPlayerMarksAndAirUnmarks() {
        Block block = stone(1, 10, 1);
        BlockMarker marker = marks.forPlayer("Steve");

        marker.changed(block);
        assertEquals(Optional.of(steve.getUniqueId()), marks.placedBy(block));

        block.setType(Material.AIR);
        marker.changed(block);
        assertEquals(Optional.empty(), marks.placedBy(block));
    }

    @Test
    void anUnknownPlayerGetsTheOfflineModeIdOnAnOfflineServer() {
        // The school's server runs in offline mode
        server.setOnlineMode(false);
        Block block = stone(2, 10, 2);

        marks.forPlayer("Alex").changed(block);

        assertEquals(Optional.of(PlayerIds.offlineId("Alex")), marks.placedBy(block));
    }

    @Test
    void anUnknownPlayerMarksNothingOnAnOnlineServer() {
        // There the id would need asking Mojang, which the main thread must not wait for
        server.setOnlineMode(true);
        Block block = stone(2, 10, 2);
        marks.markPlaced(block, steve.getUniqueId());

        marks.forPlayer("Alex").changed(block);

        assertEquals(Optional.empty(), marks.placedBy(block));
    }

    @Test
    void aRequestWithoutPlayerUnmarks() {
        Block block = stone(3, 10, 3);
        marks.markPlaced(block, steve.getUniqueId());

        marks.forPlayer(null).changed(block);

        assertEquals(Optional.empty(), marks.placedBy(block));
    }

    @Test
    void marksSurviveTheChunkUnloading() {
        Block block = stone(4, 10, 4);
        marks.markPlaced(block, steve.getUniqueId());
        assertEquals(0, storage.writes, "nothing is written block by block");

        server.getPluginManager().callEvent(new ChunkUnloadEvent(block.getChunk(), true));

        assertEquals(1, storage.writes);
        assertEquals(Optional.of(steve.getUniqueId()), marks.placedBy(block));
    }

    @Test
    void savingWritesOnlyChangedChunks() {
        marks.markPlaced(stone(0, 10, 0), steve.getUniqueId());
        marks.placedBy(stone(40, 10, 40)); // read, not changed

        server.getPluginManager().callEvent(new WorldSaveEvent(world));
        server.getPluginManager().callEvent(new WorldSaveEvent(world));

        assertEquals(1, storage.writes);
    }

    @Test
    void saveAllWritesAndForgetsEverything() {
        Block block = stone(5, 10, 5);
        marks.markPlaced(block, steve.getUniqueId());

        marks.saveAll();

        assertEquals(1, storage.writes);
        assertEquals(Optional.of(steve.getUniqueId()), marks.placedBy(block), "read back from the storage");
    }

    @Test
    void unreadableDataIsDropped() {
        Block block = stone(6, 10, 6);
        storage.write(block.getChunk(), new byte[] {9, 9, 9});

        assertEquals(Optional.empty(), marks.placedBy(block));
    }

    @Test
    void aBrokenBlockLosesItsMark() {
        Block block = stone(7, 10, 7);
        marks.markPlaced(block, steve.getUniqueId());

        server.getPluginManager().callEvent(new BlockBreakEvent(block, steve));

        assertEquals(Optional.empty(), marks.placedBy(block));
    }

    @Test
    void aCancelledBreakKeepsTheMark() {
        Block block = stone(8, 10, 8);
        marks.markPlaced(block, steve.getUniqueId());
        BlockBreakEvent event = new BlockBreakEvent(block, steve);
        event.setCancelled(true);

        server.getPluginManager().callEvent(event);

        assertEquals(Optional.of(steve.getUniqueId()), marks.placedBy(block));
    }

    @Test
    void blownUpBlocksLoseTheirMarks() {
        Block block = stone(9, 10, 9);
        marks.markPlaced(block, steve.getUniqueId());

        server.getPluginManager().callEvent(new EntityExplodeEvent(steve, block.getLocation(),
                new java.util.ArrayList<>(List.of(block)), 1f, org.bukkit.ExplosionResult.DESTROY));

        assertEquals(Optional.empty(), marks.placedBy(block));
    }

    @Test
    void theChunksOwnDataKeepsTheMarks() {
        Block block = stone(10, 10, 10);
        BlockMarks inChunks = BlockMarks.inChunks(server, new NamespacedKey("mcide", "block_owners"),
                Logger.getLogger("test"));
        inChunks.markPlaced(block, steve.getUniqueId());

        inChunks.saveAll();

        assertTrue(block.getChunk().getPersistentDataContainer().has(new NamespacedKey("mcide", "block_owners")));
        assertEquals(Optional.of(steve.getUniqueId()), inChunks.placedBy(block));
    }

    @Test
    void thePluginOffersTheMarksAsAService() {
        // With a token set, loading the plugin would open the WebSocket port
        Assumptions.assumeTrue(System.getenv("PLUGIN_TOKEN") == null || System.getenv("PLUGIN_TOKEN").isBlank());
        MockBukkit.load(McIdePlugin.class);

        BlockOwners owners = server.getServicesManager().load(BlockOwners.class);
        Block block = stone(11, 10, 11);
        owners.markPlaced(block, steve.getUniqueId());

        assertEquals(Optional.of(steve.getUniqueId()), owners.placedBy(block));
    }
}
