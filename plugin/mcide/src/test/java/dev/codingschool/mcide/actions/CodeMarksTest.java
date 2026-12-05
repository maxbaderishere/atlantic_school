package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.google.gson.JsonParser;
import dev.codingschool.mcide.actions.world.blocks.FillAction;
import dev.codingschool.mcide.actions.world.blocks.PlaceAction;
import dev.codingschool.mcide.marks.BlockMarks;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.util.Optional;
import java.util.UUID;
import java.util.logging.Logger;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;

/** The blocks code changes become its player's: what place and fill mark. */
class CodeMarksTest {
    private ServerMock server;
    private World world;
    private BlockMarks marks;
    private UUID steve;
    private UUID alex;

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
        steve = server.addPlayer("Steve").getUniqueId();
        alex = server.addPlayer("Alex").getUniqueId();
        marks = BlockMarks.inChunks(server, new NamespacedKey("mcide", "block_owners"), Logger.getLogger("test"));
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private void run(Action action, String player, String json) throws ActionException {
        Task task = action.start(new Args(JsonParser.parseString(json).getAsJsonObject(), WholeWorld.INSTANCE,
                marks.forPlayer(player)));
        while (!task.step(new Budget(1_000_000))) {
            // a big budget finishes any task in one step
        }
    }

    private Optional<UUID> owner(int x, int y, int z) {
        return marks.placedBy(world.getBlockAt(x, y, z));
    }

    @Test
    void placeMarksTheBlockAsThePlayers() throws ActionException {
        run(new PlaceAction(), "Steve", "{\"x\": 1, \"y\": 10, \"z\": 2, \"block\": \"stone\"}");

        assertEquals(Optional.of(steve), owner(1, 10, 2));
        assertEquals(Optional.empty(), owner(1, 11, 2));
    }

    @Test
    void anUnchangedBlockDoesNotBecomeThePlayers() throws ActionException {
        Block worldStone = world.getBlockAt(3, 10, 3);
        worldStone.setType(Material.STONE);

        run(new PlaceAction(), "Steve", "{\"x\": 3, \"y\": 10, \"z\": 3, \"block\": \"stone\"}");

        assertEquals(Optional.empty(), owner(3, 10, 3));
    }

    @Test
    void anotherPlayersCodeTakesTheBlockOver() throws ActionException {
        run(new PlaceAction(), "Steve", "{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"stone\"}");
        run(new PlaceAction(), "Alex", "{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"dirt\"}");

        assertEquals(Optional.of(alex), owner(0, 10, 0));
    }

    @Test
    void placingAirRemovesTheMark() throws ActionException {
        run(new PlaceAction(), "Steve", "{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"stone\"}");
        run(new PlaceAction(), "Steve", "{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"air\"}");

        assertEquals(Optional.empty(), owner(0, 10, 0));
    }

    @Test
    void fillMarksEveryBlockAcrossChunks() throws ActionException {
        run(new FillAction(32768), "Steve",
                "{\"x1\": 10, \"y1\": 5, \"z1\": 10, \"x2\": 21, \"y2\": 20, \"z2\": 21, \"block\": \"stone\"}");

        for (int x = 10; x <= 21; x++) {
            for (int y = 5; y <= 20; y++) {
                for (int z = 10; z <= 21; z++) {
                    assertEquals(Optional.of(steve), owner(x, y, z), "at " + x + "," + y + "," + z);
                }
            }
        }
        assertEquals(Optional.empty(), owner(22, 5, 22));
    }

    @Test
    void hollowFillUnmarksTheInside() throws ActionException {
        run(new FillAction(32768), "Steve",
                "{\"x1\": 0, \"y1\": 5, \"z1\": 0, \"x2\": 4, \"y2\": 9, \"z2\": 4, \"block\": \"stone\"}");
        run(new FillAction(32768), "Steve",
                "{\"x1\": 0, \"y1\": 5, \"z1\": 0, \"x2\": 4, \"y2\": 9, \"z2\": 4, \"block\": \"stone\", \"mode\": \"hollow\"}");

        assertEquals(Optional.of(steve), owner(0, 5, 0));
        assertEquals(Optional.empty(), owner(2, 7, 2));
    }

    @Test
    void codeWithoutPlayerLeavesNoMarks() throws ActionException {
        run(new PlaceAction(), "Steve", "{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"stone\"}");
        run(new PlaceAction(), null, "{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"dirt\"}");

        assertEquals(Optional.empty(), owner(0, 10, 0));
    }

    @Test
    void codeFiresNoEventsOfBuildingByHand() throws ActionException {
        // So Classroom's guard of building by hand never stops code
        int[] events = {0};
        server.getPluginManager().registerEvents(new Listener() {
            @EventHandler
            public void onPlace(BlockPlaceEvent event) {
                events[0]++;
            }

            @EventHandler
            public void onBreak(BlockBreakEvent event) {
                events[0]++;
            }
        }, MockBukkit.createMockPlugin());

        run(new PlaceAction(), "Steve", "{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"stone\", \"mode\": \"destroy\"}");
        run(new FillAction(32768), "Steve",
                "{\"x1\": 0, \"y1\": 5, \"z1\": 0, \"x2\": 4, \"y2\": 9, \"z2\": 4, \"block\": \"air\"}");

        assertEquals(0, events[0]);
    }
}
