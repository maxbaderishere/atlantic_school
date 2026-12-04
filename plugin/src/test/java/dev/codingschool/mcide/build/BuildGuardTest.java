package dev.codingschool.mcide.build;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonParser;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.world.PlaceAction;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.sign.Side;
import org.bukkit.entity.ArmorStand;
import org.bukkit.event.Event;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.block.BlockIgniteEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.block.SignChangeEvent;
import org.bukkit.event.entity.EntityPlaceEvent;
import org.bukkit.event.player.PlayerBucketEmptyEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** The build guard against a mocked server: what a player may and may not do by hand. */
class BuildGuardTest {
    private ServerMock server;
    private World world;
    private PlayerMock player;
    private BuildSettings settings;
    private final AtomicLong now = new AtomicLong(1_000_000);

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
        player = server.addPlayer();
        player.setLocale(Locale.forLanguageTag("ru-RU"));
        settings = new BuildSettings(new NamespacedKey("mcide", "build"), BuildMode.DENY);
        BuildGuard guard = new BuildGuard(settings, Set.of(Material.OAK_DOOR, Material.CHEST), now::get);
        server.getPluginManager().registerEvents(guard, MockBukkit.createMockPlugin());
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private <T extends Event> T call(T event) {
        server.getPluginManager().callEvent(event);
        return event;
    }

    private BlockPlaceEvent place(Material type) {
        Block block = world.getBlockAt(0, 10, 0);
        Block against = world.getBlockAt(0, 9, 0);
        block.setType(type);
        return call(new BlockPlaceEvent(block, block.getState(), against, new ItemStack(type), player, true,
                EquipmentSlot.HAND));
    }

    private PlayerInteractEvent rightClick(Action action, Material inHand, Block block) {
        return call(new PlayerInteractEvent(player, action, inHand == null ? null : new ItemStack(inHand), block,
                BlockFace.UP, EquipmentSlot.HAND));
    }

    private String nextActionBar() {
        Component bar = player.nextActionBar();
        return bar == null ? null : PlainTextComponentSerializer.plainText().serialize(bar);
    }

    @Test
    void placingABlockIsCancelledWithAHint() {
        assertTrue(place(Material.STONE).isCancelled());
        assertEquals("Строить руками сейчас нельзя — строй кодом!", nextActionBar());
    }

    @Test
    void blocksOfTheAlwaysAllowedListCanBePlaced() {
        assertFalse(place(Material.OAK_DOOR).isCancelled());
        assertFalse(place(Material.CHEST).isCancelled());
        assertNull(nextActionBar());
    }

    @Test
    void aPlayerAllowedToBuildPlacesAnything() {
        settings.set(player, BuildMode.ALLOW);

        assertFalse(place(Material.STONE).isCancelled());
        assertFalse(call(new PlayerBucketEmptyEvent(player, world.getBlockAt(0, 10, 0), world.getBlockAt(0, 9, 0),
                BlockFace.UP, Material.WATER_BUCKET, new ItemStack(Material.WATER_BUCKET), EquipmentSlot.HAND))
                .isCancelled());
        assertEquals(Event.Result.DEFAULT,
                rightClick(Action.RIGHT_CLICK_AIR, Material.COW_SPAWN_EGG, null).useItemInHand());
    }

    @Test
    void breakingIsAlwaysAllowed() {
        Block block = world.getBlockAt(0, 10, 0);
        block.setType(Material.STONE);

        assertFalse(call(new BlockBreakEvent(block, player)).isCancelled());
    }

    @Test
    void pouringABucketIsCancelled() {
        assertTrue(call(new PlayerBucketEmptyEvent(player, world.getBlockAt(0, 10, 0), world.getBlockAt(0, 9, 0),
                BlockFace.UP, Material.WATER_BUCKET, new ItemStack(Material.WATER_BUCKET), EquipmentSlot.HAND))
                .isCancelled());
    }

    @Test
    void placingAnArmorStandIsCancelled() {
        ArmorStand stand = world.spawn(new Location(world, 0, 10, 0), ArmorStand.class);

        assertTrue(call(new EntityPlaceEvent(stand, player, world.getBlockAt(0, 9, 0), BlockFace.UP,
                EquipmentSlot.HAND)).isCancelled());
    }

    @Test
    void lightingAFireIsCancelled() {
        assertTrue(call(new BlockIgniteEvent(world.getBlockAt(0, 10, 0), BlockIgniteEvent.IgniteCause.FLINT_AND_STEEL,
                player)).isCancelled());
    }

    @Test
    void writingOnASignIsCancelled() {
        Block sign = world.getBlockAt(0, 10, 0);
        sign.setType(Material.OAK_SIGN);

        assertTrue(call(new SignChangeEvent(sign, player, List.of(Component.text("hi")), Side.FRONT))
                .isCancelled());
    }

    @Test
    void spawnEggsAreDeniedOnABlockAndInTheAir() {
        Block ground = world.getBlockAt(0, 9, 0);
        ground.setType(Material.GRASS_BLOCK);

        assertEquals(Event.Result.DENY,
                rightClick(Action.RIGHT_CLICK_BLOCK, Material.COW_SPAWN_EGG, ground).useItemInHand());
        assertEquals(Event.Result.DENY, rightClick(Action.RIGHT_CLICK_AIR, Material.COW_SPAWN_EGG, null).useItemInHand());
    }

    @Test
    void toolsThatChangeABlockAreDeniedButTheBlockStillWorks() {
        Block log = world.getBlockAt(0, 10, 0);
        log.setType(Material.OAK_LOG);

        PlayerInteractEvent axe = rightClick(Action.RIGHT_CLICK_BLOCK, Material.IRON_AXE, log);
        assertEquals(Event.Result.DENY, axe.useItemInHand());
        assertEquals(Event.Result.ALLOW, axe.useInteractedBlock());
        assertEquals(Event.Result.DENY, rightClick(Action.RIGHT_CLICK_BLOCK, Material.BONE_MEAL, log).useItemInHand());
    }

    @Test
    void doorsChestsAndOtherItemsAreLeftAlone() {
        Block door = world.getBlockAt(0, 10, 0);
        door.setType(Material.OAK_DOOR);

        PlayerInteractEvent emptyHand = rightClick(Action.RIGHT_CLICK_BLOCK, null, door);
        assertEquals(Event.Result.ALLOW, emptyHand.useInteractedBlock());
        assertEquals(Event.Result.DEFAULT, emptyHand.useItemInHand());
        assertEquals(Event.Result.DEFAULT, rightClick(Action.RIGHT_CLICK_BLOCK, Material.BREAD, door).useItemInHand());
        assertNull(nextActionBar());
    }

    @Test
    void theHintIsNotRepeatedTooOften() {
        place(Material.STONE);
        assertTrue(place(Material.STONE).isCancelled());
        assertEquals("Строить руками сейчас нельзя — строй кодом!", nextActionBar());
        assertNull(nextActionBar());

        now.addAndGet(BuildGuard.HINT_COOLDOWN_MS);
        place(Material.STONE);

        assertEquals("Строить руками сейчас нельзя — строй кодом!", nextActionBar());
    }

    @Test
    void codeStillPlacesBlocksForAPlayerWhoMayNotBuildByHand() throws ActionException {
        Args args = new Args(JsonParser.parseString("{\"x\": 3, \"y\": 10, \"z\": 3, \"block\": \"stone\"}")
                .getAsJsonObject(), WholeWorld.INSTANCE);
        Task task = new PlaceAction().start(args);
        while (!task.step(new Budget(1_000_000))) {
            // one step is enough with this budget
        }

        assertFalse(settings.canBuildByHand(player));
        assertEquals(Material.STONE, world.getBlockAt(3, 10, 3).getType());
    }
}
