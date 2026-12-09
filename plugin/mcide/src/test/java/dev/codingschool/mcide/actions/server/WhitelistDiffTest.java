package dev.codingschool.mcide.actions.server;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class WhitelistDiffTest {
    @Test
    void offlineUuidsMatchTheServer() {
        assertEquals(UUID.fromString("5627dd98-e6be-3c21-b8a8-e92344183641"), WhitelistDiff.offlineUuid("Steve"));
        assertEquals(UUID.fromString("36532b5e-c442-3dbb-a24c-c7e55d0f979a"), WhitelistDiff.offlineUuid("Alex"));
    }

    @Test
    void anEmptyWhitelistGetsEveryNick() {
        WhitelistDiff diff = WhitelistDiff.of(List.of("Steve", "Alex"), List.of());

        assertEquals(List.of("Steve", "Alex"), diff.add());
        assertEquals(List.of(), diff.remove());
    }

    @Test
    void anExistingEntryIsNotAddedAgain() {
        List<WhitelistDiff.Entry> current = List.of(new WhitelistDiff.Entry(WhitelistDiff.offlineUuid("Steve"), "Steve", false));

        WhitelistDiff diff = WhitelistDiff.of(List.of("Steve", "Alex"), current);

        assertEquals(List.of("Alex"), diff.add());
        assertEquals(List.of(), diff.remove());
    }

    @Test
    void anExtraNonOperatorEntryIsRemoved() {
        UUID extra = new UUID(0, 7);
        List<WhitelistDiff.Entry> current = List.of(new WhitelistDiff.Entry(extra, null, false));

        WhitelistDiff diff = WhitelistDiff.of(List.of("Steve"), current);

        assertEquals(List.of("Steve"), diff.add());
        assertEquals(List.of(extra), diff.remove());
    }

    @Test
    void anOperatorStaysOnTheWhitelist() {
        UUID op = new UUID(0, 42);
        List<WhitelistDiff.Entry> current = List.of(new WhitelistDiff.Entry(op, "Admin", true));

        WhitelistDiff diff = WhitelistDiff.of(List.of("Steve"), current);

        assertEquals(List.of("Steve"), diff.add());
        assertEquals(List.of(), diff.remove());
    }

    @Test
    void aRepeatedNickIsAddedOnce() {
        WhitelistDiff diff = WhitelistDiff.of(List.of("Steve", "Steve"), List.of());

        assertEquals(List.of("Steve"), diff.add());
    }
}
