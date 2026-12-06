package dev.codingschool.mcide.protocol;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonPrimitive;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import java.util.Set;

/**
 * Typed access to request arguments; a missing or wrong argument becomes {@code bad_request}.
 * Only reads the JSON: who the request runs for and where is in {@link Call}.
 */
public final class Args {
    private final JsonObject json;

    /** @param json the request arguments */
    public Args(JsonObject json) {
        this.json = json;
    }

    /** The argument as it came, for a list or an object; {@code null} if it is absent. */
    public JsonElement raw(String name) {
        return json.get(name);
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

    /** An integer argument that may be absent or null. */
    public OptionalInt optInt(String name) throws ActionException {
        JsonElement value = json.get(name);
        if (value == null || value.isJsonNull()) {
            return OptionalInt.empty();
        }
        return OptionalInt.of(getInt(name));
    }

    /** A number argument that may be absent or null. */
    public OptionalDouble optDouble(String name) throws ActionException {
        JsonElement value = json.get(name);
        if (value == null || value.isJsonNull()) {
            return OptionalDouble.empty();
        }
        return OptionalDouble.of(getDouble(name));
    }

    public Optional<String> optString(String name) throws ActionException {
        JsonElement value = json.get(name);
        if (value == null || value.isJsonNull()) {
            return Optional.empty();
        }
        return Optional.of(getString(name));
    }

    /** A boolean argument that may be absent or null. */
    public Optional<Boolean> optBoolean(String name) throws ActionException {
        JsonElement value = json.get(name);
        if (value == null || value.isJsonNull()) {
            return Optional.empty();
        }
        if (!value.isJsonPrimitive() || !value.getAsJsonPrimitive().isBoolean()) {
            throw badRequest("'" + name + "' must be true or false");
        }
        return Optional.of(value.getAsBoolean());
    }

    /** An integer argument from {@code min} to {@code max}. */
    public int intIn(String name, int min, int max) throws ActionException {
        int value = getInt(name);
        if (value < min || value > max) {
            throw outOfRange(name, min, max);
        }
        return value;
    }

    /** An integer argument that may be absent or null; when present, from {@code min} to {@code max}. */
    public OptionalInt optIntIn(String name, int min, int max) throws ActionException {
        OptionalInt value = optInt(name);
        if (value.isPresent() && (value.getAsInt() < min || value.getAsInt() > max)) {
            throw outOfRange(name, min, max);
        }
        return value;
    }

    /** A number argument that may be absent or null; when present, from {@code min} to {@code max}. */
    public OptionalDouble optDoubleIn(String name, double min, double max) throws ActionException {
        OptionalDouble value = optDouble(name);
        if (value.isPresent() && (value.getAsDouble() < min || value.getAsDouble() > max)) {
            throw outOfRange(name, min, max);
        }
        return value;
    }

    /** Returns one of {@code allowed}, or {@code fallback} if the argument is absent. */
    public String optChoice(String name, String fallback, Set<String> allowed) throws ActionException {
        String value = optString(name).orElse(fallback);
        if (!allowed.contains(value)) {
            throw badRequest("'" + name + "' must be one of " + allowed);
        }
        return value;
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

    private static ActionException outOfRange(String name, Object min, Object max) {
        return badRequest("'" + name + "' must be from " + min + " to " + max);
    }

    private static ActionException badRequest(String message) {
        return new ActionException(ErrorCode.BAD_REQUEST, message);
    }
}
