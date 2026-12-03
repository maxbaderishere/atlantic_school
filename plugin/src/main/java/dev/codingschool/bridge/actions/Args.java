package dev.codingschool.bridge.actions;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonPrimitive;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import java.util.Optional;
import java.util.Set;
import org.bukkit.Bukkit;
import org.bukkit.World;

/** Typed access to request arguments; a missing or wrong argument becomes {@code bad_request}. */
public final class Args {
    private final JsonObject json;

    public Args(JsonObject json) {
        this.json = json;
    }

    public int getInt(String name) throws ActionException {
        JsonPrimitive value = primitive(name);
        if (!value.isNumber()) {
            throw badRequest("'" + name + "' must be an integer");
        }
        double number = value.getAsDouble();
        if (number != Math.rint(number) || number < Integer.MIN_VALUE || number > Integer.MAX_VALUE) {
            throw badRequest("'" + name + "' must be an integer");
        }
        return (int) number;
    }

    public double getDouble(String name) throws ActionException {
        JsonPrimitive value = primitive(name);
        if (!value.isNumber()) {
            throw badRequest("'" + name + "' must be a number");
        }
        double number = value.getAsDouble();
        if (!Double.isFinite(number)) {
            throw badRequest("'" + name + "' must be a finite number");
        }
        return number;
    }

    public String getString(String name) throws ActionException {
        JsonPrimitive value = primitive(name);
        if (!value.isString() || value.getAsString().isBlank()) {
            throw badRequest("'" + name + "' must be a non-empty string");
        }
        return value.getAsString();
    }

    public Optional<String> optString(String name) throws ActionException {
        JsonElement value = json.get(name);
        if (value == null || value.isJsonNull()) {
            return Optional.empty();
        }
        return Optional.of(getString(name));
    }

    /** Returns one of {@code allowed}, or {@code fallback} if the argument is absent. */
    public String optChoice(String name, String fallback, Set<String> allowed) throws ActionException {
        String value = optString(name).orElse(fallback);
        if (!allowed.contains(value)) {
            throw badRequest("'" + name + "' must be one of " + allowed);
        }
        return value;
    }

    /** Returns the world named in {@code world}, or the main world if the argument is absent. */
    public World world() throws ActionException {
        Optional<String> name = optString("world");
        if (name.isEmpty()) {
            return Bukkit.getWorlds().get(0);
        }
        World world = Bukkit.getWorld(name.get());
        if (world == null) {
            throw new ActionException(ErrorCode.WORLD_NOT_FOUND, "No world named '" + name.get() + "'");
        }
        return world;
    }

    private JsonPrimitive primitive(String name) throws ActionException {
        JsonElement value = json.get(name);
        if (value == null || value.isJsonNull()) {
            throw badRequest("'" + name + "' is required");
        }
        if (!value.isJsonPrimitive()) {
            throw badRequest("'" + name + "' has the wrong type");
        }
        return value.getAsJsonPrimitive();
    }

    private static ActionException badRequest(String message) {
        return new ActionException(ErrorCode.BAD_REQUEST, message);
    }
}
