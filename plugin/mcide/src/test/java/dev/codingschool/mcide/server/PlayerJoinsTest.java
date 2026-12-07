package dev.codingschool.mcide.server;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.codingschool.mcide.protocol.Events;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.bukkit.plugin.Plugin;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** The join events for the API against a mocked server. */
class PlayerJoinsTest {
    private ServerMock server;
    private Plugin plugin;

    /** An authenticated session that keeps what was sent to it. */
    private static final class RecordingSession implements Session {
        final List<JsonObject> sent = new ArrayList<>();

        @Override
        public boolean authenticated() {
            return true;
        }

        @Override
        public void authenticate() {
        }

        @Override
        public void send(String message) {
            sent.add(JsonParser.parseString(message).getAsJsonObject());
        }

        @Override
        public void reject(String reason) {
        }

        @Override
        public String remote() {
            return "test";
        }
    }

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        plugin = MockBukkit.createMockPlugin();
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void aJoiningPlayerIsAnnouncedToTheApi() {
        RecordingSession session = new RecordingSession();
        PlayerJoins joins = new PlayerJoins(plugin, () -> List.of(session));
        server.getPluginManager().registerEvents(joins, plugin);

        PlayerMock steve = server.addPlayer("Steve");

        assertEquals(List.of(JsonParser.parseString(Events.playerJoin(steve.getUniqueId(), "Steve"))), session.sent);
    }

    @Test
    void theApiLearnsWhoIsOnlineAfterAuth() {
        server.addPlayer("Steve");
        server.addPlayer("Alex");
        PlayerJoins joins = new PlayerJoins(plugin, List::of);
        RecordingSession session = new RecordingSession();

        joins.greet(session);
        assertTrue(session.sent.isEmpty());

        server.getScheduler().performOneTick();
        assertEquals(2, session.sent.size());
        assertEquals(Set.of("Steve", "Alex"), session.sent.stream()
                .map(event -> event.getAsJsonObject("data").get("nick").getAsString())
                .collect(Collectors.toSet()));
        assertTrue(session.sent.stream().allMatch(event -> event.get("event").getAsString().equals("player.join")));
    }
}
