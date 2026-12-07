package dev.codingschool.mcide.protocol;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.google.gson.JsonParser;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EventsTest {
    @Test
    void buildsThePlayerJoinEvent() {
        assertEquals(
                JsonParser.parseString("{\"event\": \"player.join\", \"data\": "
                        + "{\"uuid\": \"00000000-0000-0000-0000-000000000001\", \"nick\": \"Steve\"}}"),
                JsonParser.parseString(Events.playerJoin(new UUID(0, 1), "Steve")));
    }
}
