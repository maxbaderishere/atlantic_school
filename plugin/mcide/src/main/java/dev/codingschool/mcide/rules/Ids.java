package dev.codingschool.mcide.rules;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.Locale;
import org.bukkit.Keyed;
import org.bukkit.NamespacedKey;
import org.bukkit.Registry;

/**
 * Ids of the game's registries as students and config files write them: {@code stone},
 * {@code minecraft:stone}, {@code " Stone"}. The one place an id is turned into a key.
 */
public final class Ids {
    private Ids() {
    }

    /**
     * The key an id names: without surrounding spaces, in lower case, in {@code minecraft} if it
     * has no namespace.
     *
     * @return the key, or null if the id is not a key at all
     */
    public static NamespacedKey key(String id) {
        return NamespacedKey.fromString(id.strip().toLowerCase(Locale.ROOT));
    }

    /**
     * Finds what an id names in a registry.
     *
     * @param unknown the code for an id that names nothing, such as {@code unknown_item}
     * @param what    what the registry holds, for the message: {@code item} gives "Unknown item 'x'"
     * @throws ActionException {@code unknown} if the registry has nothing under this id
     */
    public static <T extends Keyed> T find(Registry<T> registry, String id, ErrorCode unknown, String what)
            throws ActionException {
        return registry.getOrThrow(keyOf(registry, id, unknown, what));
    }

    /**
     * The key of an entry of the registry: for things whose answer names them by key, as sounds do.
     *
     * @throws ActionException {@code unknown} if the registry has nothing under this id
     */
    public static NamespacedKey keyOf(Registry<?> registry, String id, ErrorCode unknown, String what)
            throws ActionException {
        NamespacedKey key = key(id);
        if (key == null || registry.get(key) == null) {
            throw unknown(unknown, what, id);
        }
        return key;
    }

    /** The error for an id that names nothing usable: "Unknown item 'x'". */
    public static ActionException unknown(ErrorCode code, String what, String id) {
        return new ActionException(code, "Unknown " + what + " '" + id + "'");
    }
}
