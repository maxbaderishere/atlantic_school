package dev.codingschool.mcide.protocol;

import com.google.gson.JsonObject;
import java.util.UUID;

/** Builds event messages: {@code {"event", "data"}}. The plugin sends events by itself, without an {@code id}. */
public final class Events {
    /** A player joined the server. */
    public static final String PLAYER_JOIN = "player.join";

    private Events() {
    }

    /** The {@code player.join} event: {@code {"event": "player.join", "data": {"uuid", "nick"}}}. */
    public static String playerJoin(UUID player, String nick) {
        JsonObject data = new JsonObject();
        data.addProperty("uuid", player.toString());
        data.addProperty("nick", nick);

        JsonObject event = new JsonObject();
        event.addProperty("event", PLAYER_JOIN);
        event.add("data", data);
        return event.toString();
    }
}
