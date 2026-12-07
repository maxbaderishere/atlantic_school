package dev.codingschool.mcide.inspect;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.McIdePlugin;
import dev.codingschool.mcide.workspace.Area;
import dev.codingschool.mcide.testing.FakePlots;
import dev.codingschool.mcide.workspace.PlayerWorkspaces;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.event.block.Action;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.bukkit.permissions.Permission;
import org.bukkit.permissions.PermissionDefault;
import org.bukkit.plugin.Plugin;
import org.bukkit.plugin.ServicePriority;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** The inspector's listener and {@code /inspect} against a mocked server. */
class InspectorTest {
    private ServerMock server;
    private World world;
    private PlayerMock player;
    private InspectorSettings settings;
    private final AtomicLong now = new AtomicLong(1_000_000);

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
        server.getPluginManager().addPermission(new Permission(InspectorListener.PERMISSION, PermissionDefault.TRUE));
        player = server.addPlayer();
        player.setLocale(Locale.forLanguageTag("ru-RU"));
        settings = new InspectorSettings(new NamespacedKey("mcide", "inspector_off"));
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private void listen(PlayerWorkspaces workspaces) {
        Plugin plugin = MockBukkit.createMockPlugin();
        server.getPluginManager().registerEvents(new InspectorListener(settings, workspaces, now::get), plugin);
    }

    private Block stoneAt(int x, int y, int z) {
        Block block = world.getBlockAt(x, y, z);
        block.setType(Material.STONE);
        return block;
    }

    private void rightClick(Block block, EquipmentSlot hand) {
        server.getPluginManager().callEvent(new PlayerInteractEvent(player, Action.RIGHT_CLICK_BLOCK,
                player.getInventory().getItemInMainHand(), block, BlockFace.UP, hand));
    }

    private String nextActionBar() {
        Component bar = player.nextActionBar();
        return bar == null ? null : PlainTextComponentSerializer.plainText().serialize(bar);
    }

    @Test
    void rightClickWithAnEmptyHandShowsTheBlock() {
        listen(PlayerWorkspaces.wholeWorld());

        rightClick(stoneAt(12, 64, -5), EquipmentSlot.HAND);

        assertEquals("stone  x 12  y 64  z -5", nextActionBar());
    }

    @Test
    void coordinatesAreLocalToThePlayersWorkspace() {
        listen(p -> new Area("world", 128, -128, 128, 128));

        rightClick(stoneAt(130, 64, -100), EquipmentSlot.HAND);
        assertEquals("stone  x 2  y 64  z 28", nextActionBar());

        rightClick(stoneAt(5, 64, 5), EquipmentSlot.HAND);
        assertEquals("stone  x -123  y 64  z 133  (вне твоего плота)", nextActionBar());
    }

    @Test
    void aBlockInAnotherWorldIsOutsideThePlot() {
        World nether = server.addSimpleWorld("world_nether");
        listen(p -> new Area("world", 128, -128, 128, 128));
        Block block = nether.getBlockAt(130, 64, -100);
        block.setType(Material.STONE);

        rightClick(block, EquipmentSlot.HAND);
        assertEquals("world_nether: stone  x 2  y 64  z 28  (вне твоего плота)", nextActionBar());
    }

    @Test
    void theInspectorShowsCoordinatesOfThePlayersPlot() {
        World plots = server.addSimpleWorld("plots");
        FakePlots fake = new FakePlots();
        fake.assign("u1", player.getUniqueId(), new PlotCell("plots", 1, 0));
        listen(PlayerWorkspaces.of(fake));
        Block corner = plots.getBlockAt(141, 64, 6);
        corner.setType(Material.STONE);
        Block border = plots.getBlockAt(140, 64, 6);
        border.setType(Material.STONE);

        rightClick(corner, EquipmentSlot.HAND);
        assertEquals("plots: stone  x -64  y -1  z -64", nextActionBar());

        rightClick(border, EquipmentSlot.HAND);
        assertEquals("plots: stone  x -65  y -1  z -64  (вне твоего плота)", nextActionBar());

        rightClick(stoneAt(5, 64, 5), EquipmentSlot.HAND);
        assertEquals("stone  x -200  y -1  z -65  (вне твоего плота)", nextActionBar());
    }

    @Test
    void aPlayerWithoutAPlotSeesWorldCoordinates() {
        World plots = server.addSimpleWorld("plots");
        FakePlots fake = new FakePlots();
        fake.assign("u2", new UUID(0, 2), new PlotCell("plots", 1, 0));
        listen(PlayerWorkspaces.of(fake));
        Block block = plots.getBlockAt(141, 64, 6);
        block.setType(Material.STONE);

        rightClick(block, EquipmentSlot.HAND);

        assertEquals("plots: stone  x 141  y 64  z 6", nextActionBar());
    }

    @Test
    void theCentreOfThePlotIsZero() {
        World plots = server.addSimpleWorld("plots");
        FakePlots fake = new FakePlots();
        fake.assign("u1", player.getUniqueId(), new PlotCell("plots", 1, 0));
        listen(PlayerWorkspaces.of(fake));
        Block centre = plots.getBlockAt(205, 65, 70);
        centre.setType(Material.STONE);
        Block grass = plots.getBlockAt(205, 64, 70);
        grass.setType(Material.GRASS_BLOCK);

        rightClick(centre, EquipmentSlot.HAND);
        assertEquals("plots: stone  x 0  y 0  z 0", nextActionBar());

        rightClick(grass, EquipmentSlot.HAND);
        assertEquals("plots: grass_block  x 0  y -1  z 0", nextActionBar());
    }

    @Test
    void nothingIsShownWithAnItemInHandOrForTheOffHand() {
        listen(PlayerWorkspaces.wholeWorld());
        Block block = stoneAt(0, 64, 0);

        rightClick(block, EquipmentSlot.OFF_HAND);
        player.getInventory().setItemInMainHand(new ItemStack(Material.DIRT));
        rightClick(block, EquipmentSlot.HAND);

        assertNull(nextActionBar());
    }

    @Test
    void theSameBlockIsNotRepeatedWhileTheButtonIsHeld() {
        listen(PlayerWorkspaces.wholeWorld());
        Block block = stoneAt(0, 64, 0);

        rightClick(block, EquipmentSlot.HAND);
        rightClick(block, EquipmentSlot.HAND);
        rightClick(stoneAt(1, 64, 0), EquipmentSlot.HAND);
        now.addAndGet(InspectorListener.REPEAT_MILLIS);
        rightClick(block, EquipmentSlot.HAND);

        assertEquals("stone  x 0  y 64  z 0", nextActionBar());
        assertEquals("stone  x 1  y 64  z 0", nextActionBar());
        assertEquals("stone  x 0  y 64  z 0", nextActionBar());
        assertNull(nextActionBar());
    }

    @Test
    void nothingIsShownWithoutThePermission() {
        listen(PlayerWorkspaces.wholeWorld());
        player.addAttachment(MockBukkit.createMockPlugin(), InspectorListener.PERMISSION, false);

        rightClick(stoneAt(0, 64, 0), EquipmentSlot.HAND);

        assertNull(nextActionBar());
    }

    @Test
    void inspectTogglesAndTakesOnOrOff() {
        listen(PlayerWorkspaces.wholeWorld());
        InspectCommand command = new InspectCommand(settings);
        Block block = stoneAt(0, 64, 0);

        assertTrue(command.onCommand(player, null, "inspect", new String[0]));
        assertFalse(settings.isOn(player));
        assertEquals("Инспектор блоков выключен", PlainTextComponentSerializer.plainText()
                .serialize(player.nextComponentMessage()));
        rightClick(block, EquipmentSlot.HAND);
        assertNull(nextActionBar());

        assertTrue(command.onCommand(player, null, "inspect", new String[] {"ON"}));
        assertTrue(settings.isOn(player));
        rightClick(block, EquipmentSlot.HAND);
        assertEquals("stone  x 0  y 64  z 0", nextActionBar());

        assertTrue(command.onCommand(player, null, "inspect", new String[] {"off"}));
        assertTrue(command.onCommand(player, null, "inspect", new String[] {"off"}));
        assertFalse(settings.isOn(player));

        assertFalse(command.onCommand(player, null, "inspect", new String[] {"maybe"}));
        assertEquals(List.of("on", "off"), command.onTabComplete(player, null, "inspect", new String[] {""}));
        assertEquals(List.of("off"), command.onTabComplete(player, null, "inspect", new String[] {"of"}));
    }

    @Test
    void thePluginRegistersTheInspectorEvenWithoutAToken() {
        // With a token set, loading the plugin would open the WebSocket port
        Assumptions.assumeTrue(System.getenv("PLUGIN_TOKEN") == null || System.getenv("PLUGIN_TOKEN").isBlank());
        MockBukkit.load(McIdePlugin.class);

        assertTrue(player.performCommand("inspect off"));
        assertTrue(player.performCommand("inspect on"));
        rightClick(stoneAt(3, 64, 4), EquipmentSlot.HAND);

        assertEquals("stone  x 3  y 64  z 4", nextActionBar());
    }

    @Test
    void thePluginShowsCoordinatesOfThePlayersPlot() {
        Assumptions.assumeTrue(System.getenv("PLUGIN_TOKEN") == null || System.getenv("PLUGIN_TOKEN").isBlank());
        World plots = server.addSimpleWorld("plots");
        FakePlots fake = new FakePlots();
        fake.assign("u1", player.getUniqueId(), new PlotCell("plots", 1, 0));
        server.getServicesManager().register(Plots.class, fake, MockBukkit.createMockPlugin(), ServicePriority.Normal);
        MockBukkit.load(McIdePlugin.class);
        Block block = plots.getBlockAt(141, 64, 6);
        block.setType(Material.STONE);

        rightClick(block, EquipmentSlot.HAND);

        assertEquals("plots: stone  x -64  y -1  z -64", nextActionBar());
    }
}
