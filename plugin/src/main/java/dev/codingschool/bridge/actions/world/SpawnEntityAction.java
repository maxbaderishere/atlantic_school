package dev.codingschool.bridge.actions.world;

import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.actions.Texts;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import net.kyori.adventure.text.Component;
import org.bukkit.Location;
import org.bukkit.NamespacedKey;
import org.bukkit.Registry;
import org.bukkit.World;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.LivingEntity;

/**
 * {@code world.spawn_entity}: spawns one mob in the centre of a block, like {@code /summon}.
 *
 * <p>Only living mobs can be spawned: no TNT, lightning, items or projectiles. Entities listed in
 * {@code FORBIDDEN_ENTITIES} are refused as well, by default {@code wither} and {@code ender_dragon}.
 *
 * <p>An optional {@code name} works like a name tag: the name shows above the mob and the mob
 * does not despawn. It is shown as plain text, see {@link Texts#plain(String)}.
 */
public final class SpawnEntityAction implements Action {
    private final int maxNameLength;
    private final Set<NamespacedKey> forbidden;

    /**
     * @param maxNameLength longest name accepted ({@code MAX_ENTITY_NAME_LENGTH}); the API checks the same limit
     * @param forbidden     entities that may not be spawned ({@code FORBIDDEN_ENTITIES})
     */
    public SpawnEntityAction(int maxNameLength, Set<NamespacedKey> forbidden) {
        this.maxNameLength = maxNameLength;
        this.forbidden = Set.copyOf(forbidden);
    }

    @Override
    public JsonObject run(Args args) throws ActionException {
        World world = args.world();
        int x = args.getInt("x");
        int y = args.getInt("y");
        int z = args.getInt("z");
        Blocks.checkHeight(world, y);
        EntityType type = parse(args.getString("entity"));
        Optional<String> name = name(args);

        Location location = new Location(world, x + 0.5, y, z + 0.5);
        Entity entity = world.spawnEntity(location, type);
        name.ifPresent(text -> {
            entity.customName(Component.text(text));
            if (entity instanceof LivingEntity living) {
                living.setRemoveWhenFarAway(false);  // like a name tag
            }
        });

        JsonObject result = new JsonObject();
        result.addProperty("uuid", entity.getUniqueId().toString());
        result.addProperty("entity", type.getKey().toString());
        if (name.isPresent()) {
            result.addProperty("name", name.get());
        } else {
            result.add("name", JsonNull.INSTANCE);
        }
        result.addProperty("world", world.getName());
        result.addProperty("x", location.getX());
        result.addProperty("y", location.getY());
        result.addProperty("z", location.getZ());
        return result;
    }

    /** Reads the optional {@code name} and turns it into plain text. */
    private Optional<String> name(Args args) throws ActionException {
        Optional<String> raw = args.optString("name");
        if (raw.isEmpty()) {
            return Optional.empty();
        }
        if (raw.get().length() > maxNameLength) {
            throw new ActionException(ErrorCode.BAD_REQUEST,
                    "'name' must be at most " + maxNameLength + " characters");
        }
        String plain = Texts.plain(raw.get());
        if (plain.isBlank()) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'name' has no visible characters");
        }
        return Optional.of(plain);
    }

    /** Parses an entity id: {@code pig} or {@code minecraft:pig}. */
    private EntityType parse(String id) throws ActionException {
        NamespacedKey key = NamespacedKey.fromString(id.toLowerCase(Locale.ROOT));
        EntityType type = key == null ? null : Registry.ENTITY_TYPE.get(key);
        if (type == null || type == EntityType.UNKNOWN) {
            throw new ActionException(ErrorCode.UNKNOWN_ENTITY, "Unknown entity '" + id + "'");
        }
        if (!type.isSpawnable() || !type.isAlive() || type == EntityType.PLAYER || forbidden.contains(type.getKey())) {
            throw new ActionException(ErrorCode.UNKNOWN_ENTITY, "Entity '" + id + "' cannot be spawned");
        }
        return type;
    }
}
