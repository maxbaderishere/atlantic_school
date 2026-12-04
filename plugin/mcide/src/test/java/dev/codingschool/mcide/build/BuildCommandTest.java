package dev.codingschool.mcide.build;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.mcide.McIdePlugin;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.mcide.McIdeAudit;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.command.CommandSender;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.bukkit.permissions.Permission;
import org.bukkit.permissions.PermissionDefault;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.command.ConsoleCommandSenderMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** {@code /build} against a mocked server: who may do what, and what goes to the audit log. */
class BuildCommandTest {
    private static final Instant NOW = Instant.parse("2026-12-04T10:15:30Z");

    private ServerMock server;
    private PlayerMock maksim;
    private PlayerMock steve;
    private BuildSettings settings;
    private final List<AuditEntry> audit = new ArrayList<>();
    private BuildCommand command;

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        server.getPluginManager().addPermission(new Permission(BuildCommand.PERMISSION, PermissionDefault.TRUE));
        server.getPluginManager().addPermission(new Permission(BuildCommand.MANAGE_PERMISSION, PermissionDefault.OP));
        maksim = server.addPlayer("Maksim");
        maksim.setOp(true);
        steve = server.addPlayer("Steve");
        for (PlayerMock player : List.of(maksim, steve)) {
            player.setLocale(Locale.forLanguageTag("ru-RU"));
        }
        settings = new BuildSettings(new NamespacedKey("mcide", "build"), BuildMode.DENY);
        command = new BuildCommand(settings, audit::add, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private boolean run(CommandSender sender, String... args) {
        return command.onCommand(sender, null, "build", args);
    }

    private static String next(PlayerMock player) {
        Component message = player.nextComponentMessage();
        return message == null ? null : PlainTextComponentSerializer.plainText().serialize(message);
    }

    @Test
    void withoutArgumentsShowsTheOwnMode() {
        assertTrue(run(steve));

        assertEquals("Стройка руками выключена (по умолчанию)", next(steve));
        assertTrue(audit.isEmpty());
    }

    @Test
    void anOpChangesTheirOwnMode() {
        assertTrue(run(maksim, "allow"));

        assertTrue(settings.canBuildByHand(maksim));
        assertEquals("Стройка руками включена", next(maksim));
        assertNull(next(maksim));

        run(maksim, "deny");

        assertFalse(settings.canBuildByHand(maksim));
        assertEquals("Стройка руками выключена — строй кодом!", next(maksim));
    }

    @Test
    void anOpChangesAnotherPlayersModeAndBothAreTold() {
        assertTrue(run(maksim, "allow", "Steve"));

        assertTrue(settings.canBuildByHand(steve));
        assertEquals("Стройка руками включена", next(steve));
        assertEquals("Steve: стройка руками включена", next(maksim));
    }

    @Test
    void everyChangeGoesToTheAuditLog() {
        run(maksim, "allow", "Steve");
        run(maksim, "reset", "Steve");

        AuditEntry.Party maksimParty = AuditEntry.Party.of(maksim);
        AuditEntry.Party steveParty = AuditEntry.Party.of(steve);
        assertEquals(List.of(
                new AuditEntry(NOW, McIdeAudit.SOURCE, maksimParty, "build.allow", steveParty),
                new AuditEntry(NOW, McIdeAudit.SOURCE, maksimParty, "build.reset", steveParty)), audit);
    }

    @Test
    void resetBringsBackTheDefault() {
        run(maksim, "allow", "Steve");
        next(steve);
        next(maksim);

        run(maksim, "reset", "Steve");

        assertEquals(Optional.empty(), settings.flag(steve));
        assertEquals("Стройка руками выключена — строй кодом!", next(steve));
        assertEquals("Steve: стройка руками выключена (по умолчанию)", next(maksim));
    }

    @Test
    void aPlayerWithoutManageMayOnlySeeTheirOwnMode() {
        assertTrue(run(steve, "allow"));
        assertEquals("Нет прав менять стройку руками", next(steve));
        assertFalse(settings.canBuildByHand(steve));

        run(steve, "status", "Maksim");
        assertEquals("Нет прав менять стройку руками", next(steve));

        run(steve, "status");
        assertEquals("Стройка руками выключена (по умолчанию)", next(steve));
        assertTrue(audit.isEmpty());
    }

    @Test
    void anOpSeesAnotherPlayersMode() {
        run(maksim, "status", "Steve");

        assertEquals("Steve: стройка руками выключена (по умолчанию)", next(maksim));
    }

    @Test
    void aPlayerWhoIsNotOnlineIsReported() {
        run(maksim, "deny", "Nobody");

        assertEquals("Игрок Nobody не в сети", next(maksim));
        assertTrue(audit.isEmpty());
    }

    @Test
    void wrongArgumentsShowTheUsage() {
        assertFalse(run(maksim, "maybe"));
        assertFalse(run(maksim, "deny", "Steve", "extra"));
    }

    @Test
    void theConsoleMustNameAPlayerAndIsAudited() {
        ConsoleCommandSenderMock console = server.getConsoleSender();

        run(console, "deny");
        assertEquals("Name a player: /build <allow|deny|reset|status> <player>",
                PlainTextComponentSerializer.plainText().serialize(console.nextComponentMessage()));

        run(console, "allow", "Steve");

        assertTrue(settings.canBuildByHand(steve));
        assertEquals(AuditEntry.Party.CONSOLE, audit.getFirst().actor());
    }

    @Test
    void tabCompletesSubcommandsAndPlayersForManagersOnly() {
        assertEquals(List.of("allow", "deny", "reset", "status"), command.onTabComplete(maksim, null, "build", new String[] {""}));
        assertEquals(List.of("deny"), command.onTabComplete(maksim, null, "build", new String[] {"d"}));
        assertEquals(List.of("Steve"), command.onTabComplete(maksim, null, "build", new String[] {"deny", "st"}));
        assertEquals(List.of(), command.onTabComplete(steve, null, "build", new String[] {""}));
    }

    @Test
    void thePluginDeniesByDefaultAndBuildAllowLetsAPlayerPlace() throws Exception {
        // With a token set, loading the plugin would open the WebSocket port
        Assumptions.assumeTrue(System.getenv("PLUGIN_TOKEN") == null || System.getenv("PLUGIN_TOKEN").isBlank());
        McIdePlugin plugin = MockBukkit.load(McIdePlugin.class);
        World world = server.addSimpleWorld("world");

        assertTrue(place(world, Material.STONE).isCancelled());
        assertFalse(place(world, Material.OAK_DOOR).isCancelled());

        assertTrue(maksim.performCommand("build allow"));

        assertFalse(place(world, Material.STONE).isCancelled());
        // The audit log is the plugins' shared service, and disabling McIde writes what is queued
        assertTrue(server.getServicesManager().isProvidedFor(AuditLog.class));
        server.getPluginManager().disablePlugin(plugin);
        Path auditFile = plugin.getDataFolder().toPath().resolve("audit.log");
        assertTrue(Files.readString(auditFile, StandardCharsets.UTF_8).contains("\"action\":\"build.allow\""));
    }

    private BlockPlaceEvent place(World world, Material type) {
        Block block = world.getBlockAt(0, 10, 0);
        block.setType(type);
        BlockPlaceEvent event = new BlockPlaceEvent(block, block.getState(), world.getBlockAt(0, 9, 0),
                new ItemStack(type), maksim, true, EquipmentSlot.HAND);
        server.getPluginManager().callEvent(event);
        return event;
    }
}
