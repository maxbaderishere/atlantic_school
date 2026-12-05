package dev.codingschool.mcide.actions;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.Registry;
import org.bukkit.inventory.ItemStack;

/**
 * The items commands may hand out ({@code player.give}, {@code world.drop_item}): parses an id,
 * refuses what is forbidden and checks the count.
 *
 * <p>Forbidden are the ids of {@code FORBIDDEN_ITEMS} (command and technical blocks, portals,
 * unbreakable blocks) and every spawn egg: mobs come from code, through {@code world.spawn_entity}.
 */
public final class Items {
    private static final String SPAWN_EGG_SUFFIX = "_spawn_egg";

    private final Set<NamespacedKey> forbidden;
    private final int maxCount;

    /**
     * @param forbidden item ids no command hands out ({@code FORBIDDEN_ITEMS})
     * @param maxCount  most items in one request ({@code MAX_ITEM_COUNT}); the API checks the same limit
     */
    public Items(Set<NamespacedKey> forbidden, int maxCount) {
        this.forbidden = Set.copyOf(forbidden);
        this.maxCount = maxCount;
    }

    /**
     * Reads the item id in {@code item}: {@code diamond} or {@code minecraft:diamond}.
     *
     * @throws ActionException {@code unknown_item} if there is no such item (blocks such as
     *                         {@code water} are not items), {@code forbidden_item} if it is forbidden
     */
    public Material item(Args args) throws ActionException {
        String id = args.getString("item");
        Material material = parse(id);
        if (forbidden.contains(material.getKey()) || material.getKey().getKey().endsWith(SPAWN_EGG_SUFFIX)) {
            throw new ActionException(ErrorCode.FORBIDDEN_ITEM, "Item '" + id + "' cannot be given by code");
        }
        return material;
    }

    /**
     * Parses an item id, {@code diamond} or {@code minecraft:diamond}, without the forbidden check:
     * for commands that take items away, such as {@code player.clear_inventory}.
     *
     * @throws ActionException {@code unknown_item} if there is no such item
     */
    public static Material parse(String id) throws ActionException {
        NamespacedKey key = NamespacedKey.fromString(id.strip().toLowerCase(Locale.ROOT));
        Material material = key == null ? null : Registry.MATERIAL.get(key);
        if (material == null || !material.isItem() || material.isAir()) {
            throw new ActionException(ErrorCode.UNKNOWN_ITEM, "Unknown item '" + id + "'");
        }
        return material;
    }

    /** Reads {@code count}: 1 if absent, at most {@code MAX_ITEM_COUNT}. */
    public int count(Args args) throws ActionException {
        int count = args.optInt("count").orElse(1);
        if (count < 1 || count > maxCount) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'count' must be from 1 to " + maxCount);
        }
        return count;
    }

    /** So many items as stacks no bigger than the item's own stack size (16 ender pearls, 1 sword). */
    public static List<ItemStack> stacks(Material material, int count) {
        List<ItemStack> stacks = new ArrayList<>();
        int size = material.getMaxStackSize();
        for (int left = count; left > 0; left -= size) {
            stacks.add(new ItemStack(material, Math.min(size, left)));
        }
        return stacks;
    }
}
