package dev.codingschool.classroom.build;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;
import org.bukkit.NamespacedKey;
import org.bukkit.persistence.PersistentDataType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

class BuildSettingsTest {
    private static final NamespacedKey KEY = new NamespacedKey("classroom", "build");

    private PlayerMock player;

    @BeforeEach
    void setUp() {
        ServerMock server = MockBukkit.mock();
        player = server.addPlayer();
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void aPlayerWithoutAFlagGetsTheDefault() {
        assertFalse(new BuildSettings(KEY, BuildMode.DENY).canBuildByHand(player));
        assertTrue(new BuildSettings(KEY, BuildMode.ALLOW).canBuildByHand(player));
        assertEquals(Optional.empty(), new BuildSettings(KEY, BuildMode.DENY).flag(player));
    }

    @Test
    void theFlagWinsOverTheDefault() {
        BuildSettings settings = new BuildSettings(KEY, BuildMode.DENY);

        settings.set(player, BuildMode.ALLOW);

        assertTrue(settings.canBuildByHand(player));
        assertEquals(Optional.of(BuildMode.ALLOW), settings.flag(player));

        settings.set(player, BuildMode.DENY);

        assertFalse(settings.canBuildByHand(player));
    }

    @Test
    void theFlagIsKeptInThePlayersData() {
        new BuildSettings(KEY, BuildMode.DENY).set(player, BuildMode.ALLOW);

        assertEquals("allow", player.getPersistentDataContainer().get(KEY, PersistentDataType.STRING));
        // Another instance, as after a restart, reads the same flag
        assertTrue(new BuildSettings(KEY, BuildMode.DENY).canBuildByHand(player));
    }

    @Test
    void resetBringsBackTheDefault() {
        BuildSettings settings = new BuildSettings(KEY, BuildMode.DENY);
        settings.set(player, BuildMode.ALLOW);

        settings.reset(player);

        assertFalse(settings.canBuildByHand(player));
        assertFalse(player.getPersistentDataContainer().has(KEY));
    }

    @Test
    void anUnknownStoredValueCountsAsNoFlag() {
        player.getPersistentDataContainer().set(KEY, PersistentDataType.STRING, "maybe");

        assertEquals(Optional.empty(), new BuildSettings(KEY, BuildMode.DENY).flag(player));
        assertEquals(BuildMode.DENY, new BuildSettings(KEY, BuildMode.DENY).mode(player));
    }

    @Test
    void modeParsesTheWordsOfCommandsAndConfig() {
        assertEquals(Optional.of(BuildMode.ALLOW), BuildMode.parse("allow"));
        assertEquals(Optional.of(BuildMode.DENY), BuildMode.parse(" DENY "));
        assertEquals(Optional.empty(), BuildMode.parse("off"));
        assertEquals(Optional.empty(), BuildMode.parse(null));
        assertEquals("deny", BuildMode.DENY.id());
    }

    @Test
    void aFlagSetInMcIdeMovesToTheNewKey() {
        player.getPersistentDataContainer().set(BuildSettings.LEGACY_KEY, PersistentDataType.STRING, "allow");
        BuildSettings settings = new BuildSettings(KEY, BuildSettings.LEGACY_KEY, BuildMode.DENY);

        assertTrue(settings.canBuildByHand(player));
        assertEquals("allow", player.getPersistentDataContainer().get(KEY, PersistentDataType.STRING));
        assertFalse(player.getPersistentDataContainer().has(BuildSettings.LEGACY_KEY));
    }

    @Test
    void theNewFlagWinsOverAnOldOne() {
        BuildSettings settings = new BuildSettings(KEY, BuildSettings.LEGACY_KEY, BuildMode.DENY);
        settings.set(player, BuildMode.DENY);
        player.getPersistentDataContainer().set(BuildSettings.LEGACY_KEY, PersistentDataType.STRING, "allow");

        assertFalse(settings.canBuildByHand(player));
        assertFalse(player.getPersistentDataContainer().has(BuildSettings.LEGACY_KEY));
    }

    @Test
    void resetRemovesTheOldFlagToo() {
        player.getPersistentDataContainer().set(BuildSettings.LEGACY_KEY, PersistentDataType.STRING, "allow");
        BuildSettings settings = new BuildSettings(KEY, BuildSettings.LEGACY_KEY, BuildMode.DENY);

        settings.reset(player);

        assertFalse(settings.canBuildByHand(player));
    }
}
