package dev.codingschool.mcide.server;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.codingschool.mcide.workspace.Area;
import java.util.ArrayList;
import java.util.List;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.event.player.PlayerMoveEvent;
import org.bukkit.event.player.PlayerToggleSneakEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.bukkit.plugin.PluginManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

class PlayerEventsTest {
    private final List<JsonObject> actions = new ArrayList<>();
    private PlayerMock player;
    private PluginManager bus;
    private Block stone;
    private World world;

    @BeforeEach
    void setUp() {
        var server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
        player = server.addPlayer("Steve");
        stone = world.getBlockAt(22, 63, 23);
        stone.setType(Material.STONE);
        player.teleport(new Location(world, 22, 64, 23));
        bus = server.getPluginManager();
        var listener = new PlayerEvents(id -> new Area("world", 10, 10, 20, 20, 20, 64, 20), message -> {
            JsonObject event = JsonParser.parseString(message).getAsJsonObject();
            assertEquals("player.action", event.get("event").getAsString());
            actions.add(event.getAsJsonObject("data"));
        });
        bus.registerEvents(listener, MockBukkit.createMockPlugin());
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void onlySuccessfulActionsOnThePlotReachTheStudent() {
        var cancelled = new BlockBreakEvent(stone, player);
        cancelled.setCancelled(true);
        bus.callEvent(cancelled);
        bus.callEvent(new BlockBreakEvent(world.getBlockAt(0, 63, 0), player));
        bus.callEvent(new BlockBreakEvent(stone, player));
        bus.callEvent(new BlockPlaceEvent(stone, stone.getState(), stone.getRelative(BlockFace.DOWN),
                new ItemStack(Material.STONE), player, true, EquipmentSlot.HAND));
        for (var hand : List.of(EquipmentSlot.HAND, EquipmentSlot.OFF_HAND)) {
            bus.callEvent(new PlayerInteractEvent(player, Action.RIGHT_CLICK_BLOCK, null, stone, BlockFace.UP, hand));
        }
        bus.callEvent(new PlayerToggleSneakEvent(player, true));
        bus.callEvent(new PlayerToggleSneakEvent(player, false));
        assertEquals(List.of("break", "place", "click", "sneak"),
                actions.stream().map(a -> a.get("kind").getAsString()).toList());
        for (var action : actions) {
            assertEquals("Steve", action.get("nick").getAsString());
            assertEquals("stone", action.get("block").getAsString());
            assertEquals(2, action.get("x").getAsInt());
            assertEquals(-1, action.get("y").getAsInt());
            assertEquals(3, action.get("z").getAsInt());
        }
    }

    @Test
    void aStepFiresOnceOnEntryAndAgainOnLanding() {
        var feet = player.getLocation();
        bus.callEvent(new PlayerMoveEvent(player, feet.clone().subtract(1, 0, 0), feet));
        bus.callEvent(new PlayerMoveEvent(player, feet, feet.clone().add(0.2, 0, 0)));
        bus.callEvent(new PlayerMoveEvent(player, feet.clone().add(0, 0.3, 0), feet));
        assertEquals(List.of("step", "step"), actions.stream().map(a -> a.get("kind").getAsString()).toList());
    }
}
