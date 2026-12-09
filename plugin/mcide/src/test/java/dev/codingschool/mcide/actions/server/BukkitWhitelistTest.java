package dev.codingschool.mcide.actions.server;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** {@link BukkitWhitelist} against a mocked server. */
class BukkitWhitelistTest {
    private ServerMock server;
    private BukkitWhitelist whitelist;

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        whitelist = new BukkitWhitelist(server);
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void addsANickAndListsIt() {
        whitelist.add("Steve");

        List<WhitelistDiff.Entry> entries = whitelist.entries();

        assertEquals(1, entries.size());
        assertEquals("Steve", entries.get(0).name());
        assertFalse(entries.get(0).op());
    }

    @Test
    void removesAPlayerAndKicksThemWhenOnline() {
        PlayerMock steve = server.addPlayer("Steve");
        whitelist.add("Steve");
        UUID uuid = steve.getUniqueId();

        whitelist.remove(uuid);

        assertTrue(whitelist.entries().isEmpty());
        assertFalse(steve.isOnline());
    }
}
