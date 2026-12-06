package dev.codingschool.mcide.actions;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonPrimitive;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.workspace.BlockPos;
import dev.codingschool.mcide.workspace.Workspace;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import java.util.Set;
import org.bukkit.Bukkit;
import org.bukkit.World;

/**
 * Typed access to request arguments; a missing or wrong argument becomes {@code bad_request}.
 * Coordinates are read through the owner's {@link Workspace}, so actions get world coordinates.
 * Blocks the request changes are marked through its {@link BlockMarker}.
 */
public final class Args {
    private final JsonObject json;
    private final Workspace workspace;
    private final BlockMarker marker;
    private final String owner;

    /**
     * @param json      the request arguments
     * @param workspace where the request's owner works; translates their coordinates
     * @param marker    marks the blocks the request changes as its player's
     * @param owner     id of the user the request runs for; {@code null} only in tests and for the old
     *                  constructors; requests from the API always carry one (the API's own use {@code "api"})
     */
    public Args(JsonObject json, Workspace workspace, BlockMarker marker, String owner) {
        this.json = json;
        this.workspace = workspace;
        this.marker = marker;
        this.owner = owner;
    }

    /** Arguments of a request without an owner. */
    public Args(JsonObject json, Workspace workspace, BlockMarker marker) {
        this(json, workspace, marker, null);
    }

    /** Arguments of a request whose changed blocks are not marked. */
    public Args(JsonObject json, Workspace workspace) {
        this(json, workspace, BlockMarker.NONE);
    }

    /**
     * Other arguments of the same request: the same workspace, marker and owner. Lets an action
     * read the parts of a list argument, such as the entries of {@code world.place_many}, like arguments.
     */
    public Args with(JsonObject other) {
        return new Args(other, workspace, marker, owner);
    }

    /** The argument as it came, for a list or an object; {@code null} if it is absent. */
    public JsonElement raw(String name) {
        return json.get(name);
    }

    /** Id of the user the request runs for, if it has one. */
    public Optional<String> owner() {
        return Optional.ofNullable(owner);
    }

    /** Marks the blocks the request changes as its player's. */
    public BlockMarker marker() {
        return marker;
    }

    /** The workspace of the request's owner, to turn world coordinates in a response into local ones. */
    public Workspace workspace() {
        return workspace;
    }

    /**
     * Reads three integer arguments as a block in the owner's coordinates.
     *
     * @return the block in world coordinates
     * @throws ActionException {@code bad_request} for a bad argument, {@code out_of_workspace} if the
     *                         block is outside the owner's workspace
     */
    public BlockPos blockPos(String x, String y, String z) throws ActionException {
        return workspace.toWorld(new BlockPos(getInt(x), getInt(y), getInt(z)));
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
