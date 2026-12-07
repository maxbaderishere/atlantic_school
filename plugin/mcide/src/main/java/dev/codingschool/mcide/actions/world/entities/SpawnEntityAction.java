package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Results;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.rules.Heights;
import dev.codingschool.mcide.rules.Ids;
import dev.codingschool.mcide.rules.Texts;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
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
        Heights.check(world, call.workspace(), pos.y());
        EntityType type = parse(args.getString("entity"));
        Optional<String> name = visibleName(args, maxNameLength);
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
        Results.exact(result, call.workspace(), location);
        return result;
    }

    /**
     * Reads the optional {@code name} of an entity and turns it into plain text; {@code world.entity_set_name}
     * reads it the same way.
     *
     * @param maxNameLength longest name accepted ({@code MAX_ENTITY_NAME_LENGTH})
     * @return the plain name, or empty if the argument is absent or null
     * @throws ActionException {@code bad_request} if the name is too long or has no visible characters
     */
    static Optional<String> visibleName(Args args, int maxNameLength) throws ActionException {
        Optional<String> raw = args.optString("name");
        return raw.isEmpty() ? Optional.empty() : Optional.of(Texts.visible(raw.get(), "name", maxNameLength));
    }

    /** Parses an entity id, in lower case and without spaces: {@code pig} or {@code minecraft:pig}. */
    private EntityType parse(String id) throws ActionException {
        EntityType type = Ids.findExact(Registry.ENTITY_TYPE, id, ErrorCode.UNKNOWN_ENTITY, "entity");
        if (type == EntityType.UNKNOWN) {
            throw Ids.unknown(ErrorCode.UNKNOWN_ENTITY, "entity", id);
        }
        if (!type.isSpawnable() || !type.isAlive() || type == EntityType.PLAYER || forbidden.contains(type.getKey())) {
            throw new ActionException(ErrorCode.UNKNOWN_ENTITY, "Entity '" + id + "' cannot be spawned");
        }
        return type;
    }
}
