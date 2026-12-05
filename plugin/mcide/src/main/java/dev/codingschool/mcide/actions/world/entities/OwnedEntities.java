package dev.codingschool.mcide.actions.world.entities;

import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.UUID;
import org.bukkit.Bukkit;
import org.bukkit.NamespacedKey;
import org.bukkit.entity.Entity;
import org.bukkit.persistence.PersistentDataType;

/**
 * The rule "a student controls only their own entities".
 *
 * <p>{@code world.spawn_entity} writes the id of the user who asked into the entity's persistent data
 * ({@link #OWNER}); every action that works with an existing entity finds it through {@link #find(Args)},
 * which compares that id with the owner of the request. Entities spawned before owners were
 * recorded have none and are not reachable by students.
 */
public final class OwnedEntities {
    /** Persistent data key holding the id of the user who spawned the entity. */
    public static final NamespacedKey OWNER = new NamespacedKey("mcide", "owner");

    /** Persistent data key holding the target a walking entity goes to, as {@code "x,y,z"}. */
    public static final NamespacedKey TARGET = new NamespacedKey("mcide", "target");

    private OwnedEntities() {
    }

    /** Records {@code owner} as the one who controls {@code entity}. */
    public static void mark(Entity entity, String owner) {
        entity.getPersistentDataContainer().set(OWNER, PersistentDataType.STRING, owner);
    }

    /**
     * Finds the entity named in {@code uuid} and checks that the request's owner spawned it.
     *
     * @throws ActionException {@code bad_request} if {@code uuid} is not a UUID, {@code entity_gone}
     *                         if there is no such valid entity, {@code not_your_entity} if it belongs
     *                         to someone else or to no one
     */
    public static Entity find(Args args) throws ActionException {
        String text = args.getString("uuid");
        UUID uuid;
        try {
            uuid = UUID.fromString(text);
        } catch (IllegalArgumentException e) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'uuid' is not a UUID");
        }
        Entity entity = Bukkit.getEntity(uuid);
        if (entity == null || !entity.isValid()) {
            throw new ActionException(ErrorCode.ENTITY_GONE, "The entity is gone: it died, was removed or is far away");
        }
        String owner = entity.getPersistentDataContainer().get(OWNER, PersistentDataType.STRING);
        if (owner == null || !args.owner().map(owner::equals).orElse(false)) {
            throw new ActionException(ErrorCode.NOT_YOUR_ENTITY,
                    "This entity is not yours: you can only control the ones your code spawned");
        }
        return entity;
    }
}
