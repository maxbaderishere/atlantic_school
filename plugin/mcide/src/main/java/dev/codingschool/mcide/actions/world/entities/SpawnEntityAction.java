package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Texts;
import dev.codingschool.mcide.actions.world.Blocks;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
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
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        World world = call.world();
        BlockPos pos = call.blockPos("x", "y", "z");
        Blocks.checkHeight(world, pos.y());
        EntityType type = parse(args.getString("entity"));
        Optional<String> name = name(args);
        return Task.instant(() -> spawn(world, pos, type, name, call));
    }

    private static JsonObject spawn(World world, BlockPos pos, EntityType type, Optional<String> name, Call call) {
        Location location = new Location(world, pos.x() + 0.5, pos.y(), pos.z() + 0.5);
        Entity entity = world.spawnEntity(location, type);
        OwnedEntities.mark(entity, call.owner());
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
        double[] local = call.workspace().toLocal(location.getX(), location.getY(), location.getZ());
        result.addProperty("x", local[0]);
        result.addProperty("y", local[1]);
        result.addProperty("z", local[2]);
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
