package dev.codingschool.mcide.protocol;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import dev.codingschool.api.plots.PlotCell;

/**
 * A request from the API:
 * {@code {"id": 1, "action": "world.get_block", "args": {...}, "owner": "42", "player": "Steve",
 * "plot": {"world": "plots", "gx": 1, "gz": 0}}}.
 *
 * @param id     number the response must echo
 * @param action action name
 * @param args   action arguments; empty if the request has none
 * @param owner  id of the user the request runs for, which picks its queue;
 *               {@link #API_OWNER} if the request has none
 * @param player Minecraft nick of that user, whose code the blocks it places belong to;
 *               {@code null} if the request has none (requests of the API itself)
 * @param plot   cell of the plot the request works in; {@code null} if the request has none
 *               (requests of the API itself, tests), then it works in the whole world
 */
public record Request(long id, String action, JsonObject args, String owner, String player, PlotCell plot) {

    /** Owner of requests sent by the API on its own behalf, without a user. */
    public static final String API_OWNER = "api";

    /** A message that cannot be read as a request; {@code id} is null if it was not found either. */
    public static final class Malformed extends Exception {
        private final Long id;

        Malformed(Long id, String message) {
            super(message);
            this.id = id;
        }

        public Long id() {
            return id;
        }
    }

    public static Request parse(String raw) throws Malformed {
        JsonObject json;
        try {
            JsonElement element = JsonParser.parseString(raw);
            if (!element.isJsonObject()) {
                throw new Malformed(null, "Request must be a JSON object");
            }
            json = element.getAsJsonObject();
        } catch (JsonParseException e) {
            throw new Malformed(null, "Request is not valid JSON");
        }

        JsonElement id = json.get("id");
        if (id == null || !id.isJsonPrimitive() || !id.getAsJsonPrimitive().isNumber()) {
            throw new Malformed(null, "'id' must be a number");
        }
        long requestId = id.getAsLong();

        JsonElement action = json.get("action");
        if (action == null || !action.isJsonPrimitive() || !action.getAsJsonPrimitive().isString()) {
            throw new Malformed(requestId, "'action' must be a string");
        }

        JsonElement args = json.get("args");
        if (args == null || args.isJsonNull()) {
            args = new JsonObject();
        } else if (!args.isJsonObject()) {
            throw new Malformed(requestId, "'args' must be an object");
        }
        JsonElement owner = json.get("owner");
        String requestOwner;
        if (owner == null || owner.isJsonNull()) {
            requestOwner = API_OWNER;
        } else if (owner.isJsonPrimitive() && owner.getAsJsonPrimitive().isString()
                && !owner.getAsString().isBlank()) {
            requestOwner = owner.getAsString();
        } else {
            throw new Malformed(requestId, "'owner' must be a non-empty string");
        }
        JsonElement player = json.get("player");
        String requestPlayer;
        if (player == null || player.isJsonNull()) {
            requestPlayer = null;
        } else if (player.isJsonPrimitive() && player.getAsJsonPrimitive().isString()
                && !player.getAsString().isBlank()) {
            requestPlayer = player.getAsString();
        } else {
            throw new Malformed(requestId, "'player' must be a non-empty string");
        }
        return new Request(requestId, action.getAsString(), args.getAsJsonObject(), requestOwner, requestPlayer,
                plot(json.get("plot"), requestId));
    }

    private static PlotCell plot(JsonElement element, long requestId) throws Malformed {
        if (element == null || element.isJsonNull()) {
            return null;
        }
        Malformed bad = new Malformed(requestId,
                "'plot' must be an object with a world name and integer gx and gz");
        if (!element.isJsonObject()) {
            throw bad;
        }
        JsonObject plot = element.getAsJsonObject();
        JsonElement world = plot.get("world");
        if (world == null || !world.isJsonPrimitive() || !world.getAsJsonPrimitive().isString()
                || world.getAsString().isBlank()) {
            throw bad;
        }
        return new PlotCell(world.getAsString(), cellCoordinate(plot.get("gx"), bad), cellCoordinate(plot.get("gz"), bad));
    }

    private static int cellCoordinate(JsonElement element, Malformed bad) throws Malformed {
        if (element == null || !element.isJsonPrimitive() || !element.getAsJsonPrimitive().isNumber()) {
            throw bad;
        }
        double value = element.getAsDouble();
        if (value != Math.rint(value) || value < Integer.MIN_VALUE || value > Integer.MAX_VALUE) {
            throw bad;
        }
        return (int) value;
    }
}
