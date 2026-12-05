package dev.codingschool.classroom.build;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.blocks.BlockOwners;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.entity.ArmorStand;
import org.bukkit.event.Event;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.entity.EntityDamageByEntityEvent;
import org.bukkit.event.entity.EntityDamageEvent;
import org.bukkit.event.player.PlayerBucketFillEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** Breaking by hand and marking what is placed by hand, against a mocked server. */
class BreakGuardTest {
    private ServerMock server;
    private World world;
    private PlayerMock steve;
    private PlayerMock alex;
    private BuildSettings settings;
    private final Map<Block, UUID> marks = new HashMap<>();
    private final Set<UUID> steveCrew = new HashSet<>();

    /** McIde's marks, kept in a map. */
    private final BlockOwners owners = new BlockOwners() {
        @Override
        public Optional<UUID> placedBy(Block block) {
            return Optional.ofNullable(marks.get(block));
        }

        @Override
        public void markPlaced(Block block, UUID player) {
            marks.put(block, player);
        }
    };

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
        steve = server.addPlayer("Steve");
        alex = server.addPlayer("Alex");
        steve.setLocale(Locale.forLanguageTag("ru-RU"));
        steveCrew.add(steve.getUniqueId());
        settings = new BuildSettings(new NamespacedKey("classroom", "build"), BuildMode.DENY);
        Hints hints = new Hints(new AtomicLong(1_000_000)::getAndIncrement);
        BuildArea area = (who, block) -> block.getX() < 1000;
        Crew crew = player -> player == steve ? steveCrew : Set.of(player.getUniqueId());
        var plugin = MockBukkit.createMockPlugin();
        server.getPluginManager().registerEvents(
                new BuildGuard(settings, area, Set.of(Material.OAK_DOOR), hints), plugin);
        server.getPluginManager().registerEvents(new BreakGuard(settings, area, crew, owners, hints), plugin);
        server.getPluginManager().registerEvents(new HandPlacements(owners), plugin);
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private Block block(int x, Material type) {
        Block block = world.getBlockAt(x, 10, 0);
        block.setType(type);
        return block;
    }

    private boolean breaks(Block block) {
        BlockBreakEvent event = new BlockBreakEvent(block, steve);
        server.getPluginManager().callEvent(event);
        return !event.isCancelled();
    }

    private String nextActionBar() {
        Component bar = steve.nextActionBar();
        return bar == null ? null : PlainTextComponentSerializer.plainText().serialize(bar);
    }

    @Test
    void underDenyOnlyOwnBlocksBreak() {
        Block own = block(0, Material.STONE);
        Block worlds = block(1, Material.STONE);
        Block alexs = block(2, Material.STONE);
        marks.put(own, steve.getUniqueId());
        marks.put(alexs, alex.getUniqueId());

        assertTrue(breaks(own));
        assertFalse(breaks(worlds));
        assertEquals("Ломать можно только то, что построил ты", nextActionBar());
        assertFalse(breaks(alexs));
    }

    @Test
    void underDenyTheCrewsBlocksBreak() {
        Block alexs = block(0, Material.STONE);
        marks.put(alexs, alex.getUniqueId());
        steveCrew.add(alex.getUniqueId());

        assertTrue(breaks(alexs));
    }

    @Test
    void underAllowAnythingBreaks() {
        settings.set(steve, BuildMode.ALLOW);

        assertTrue(breaks(block(0, Material.STONE)));
    }

    @Test
    void nothingBreaksOutsideTheArea() {
        settings.set(steve, BuildMode.ALLOW);
        Block own = block(1000, Material.STONE);
        marks.put(own, steve.getUniqueId());

        assertFalse(breaks(own));
        assertEquals("Здесь строить нельзя — это не твой участок", nextActionBar());
    }

    @Test
    void aBlockPlacedByHandBecomesOwn() {
        Block door = block(0, Material.OAK_DOOR);
        BlockPlaceEvent place = new BlockPlaceEvent(door, door.getState(), world.getBlockAt(0, 9, 0),
                new ItemStack(Material.OAK_DOOR), steve, true, EquipmentSlot.HAND);
        server.getPluginManager().callEvent(place);

        assertFalse(place.isCancelled());
        assertEquals(steve.getUniqueId(), marks.get(door));
        assertTrue(breaks(door));
    }

    @Test
    void aCancelledPlacementMarksNothing() {
        Block stone = block(0, Material.STONE);
        BlockPlaceEvent place = new BlockPlaceEvent(stone, stone.getState(), world.getBlockAt(0, 9, 0),
                new ItemStack(Material.STONE), steve, true, EquipmentSlot.HAND);
        server.getPluginManager().callEvent(place);

        assertTrue(place.isCancelled());
        assertFalse(marks.containsKey(stone));
    }

    @Test
    void aBucketTakesOnlyOwnLiquid() {
        Block own = block(0, Material.WATER);
        Block worlds = block(1, Material.WATER);
        marks.put(own, steve.getUniqueId());

        assertFalse(fill(own).isCancelled());
        assertTrue(fill(worlds).isCancelled());
    }

    private PlayerBucketFillEvent fill(Block water) {
        PlayerBucketFillEvent event = new PlayerBucketFillEvent(steve, water, water,
                BlockFace.UP, Material.BUCKET, new ItemStack(Material.BUCKET), EquipmentSlot.HAND);
        server.getPluginManager().callEvent(event);
        return event;
    }

    @Test
    void onlyOwnFarmlandIsTrampled() {
        Block own = block(0, Material.FARMLAND);
        Block worlds = block(1, Material.FARMLAND);
        marks.put(own, steve.getUniqueId());

        assertFalse(trample(own).isCancelled());
        assertTrue(trample(worlds).isCancelled());
    }

    private PlayerInteractEvent trample(Block farmland) {
        PlayerInteractEvent event = new PlayerInteractEvent(steve, Action.PHYSICAL, null, farmland, BlockFace.UP);
        server.getPluginManager().callEvent(event);
        return event;
    }

    @Test
    void armorStandsAreNotBrokenUnderDeny() {
        ArmorStand stand = world.spawn(new Location(world, 0, 10, 0), ArmorStand.class);

        assertTrue(hit(stand).isCancelled());

        settings.set(steve, BuildMode.ALLOW);
        assertFalse(hit(stand).isCancelled());
    }

    @SuppressWarnings("removal")
    private EntityDamageByEntityEvent hit(ArmorStand stand) {
        EntityDamageByEntityEvent event = new EntityDamageByEntityEvent(steve, stand,
                EntityDamageEvent.DamageCause.ENTITY_ATTACK, 1.0);
        server.getPluginManager().callEvent(event);
        return event;
    }

    @Test
    void aDoorPlacedByHandStaysUsable() {
        Block door = block(0, Material.OAK_DOOR);
        PlayerInteractEvent open = new PlayerInteractEvent(steve, Action.RIGHT_CLICK_BLOCK, null, door, BlockFace.UP);
        server.getPluginManager().callEvent(open);

        assertNotEquals(Event.Result.DENY, open.useInteractedBlock());
    }
}
