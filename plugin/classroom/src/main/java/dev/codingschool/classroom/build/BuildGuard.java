package dev.codingschool.classroom.build;

import io.papermc.paper.event.player.PlayerOpenSignEvent;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.LongSupplier;
import org.bukkit.Material;
import org.bukkit.Tag;
import org.bukkit.entity.Player;
import org.bukkit.event.Cancellable;
import org.bukkit.event.Event;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockIgniteEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.block.SignChangeEvent;
import org.bukkit.event.entity.EntityPlaceEvent;
import org.bukkit.event.hanging.HangingPlaceEvent;
import org.bukkit.event.player.PlayerBucketEmptyEvent;
import org.bukkit.event.player.PlayerInteractEntityEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.inventory.ItemStack;

/**
 * Cancels what a player adds to the world by hand when {@link BuildPolicy} denies it: blocks,
 * poured buckets, paintings and frames, armor stands and other placed entities, fire, sign text,
 * blocks changed with a tool, and mobs from spawn eggs (mobs come from code). Breaking by hand
 * is always allowed, and so is placing the blocks of the always-allowed list (doors, chests,
 * buttons). The cancelled player gets a hint over the hotbar, at most once per
 * {@link #HINT_COOLDOWN_MS}.
 *
 * <p>Code from the IDE is not affected: it changes blocks without firing these events.
 */
public final class BuildGuard implements Listener {
    /** How long, in milliseconds, the hint stays quiet after it was shown to a player. */
    public static final long HINT_COOLDOWN_MS = 2000;

    /** Items that change the clicked block: bone meal grows it, honeycomb waxes it. */
    private static final Set<Material> BLOCK_CHANGING_ITEMS = Set.of(Material.BONE_MEAL, Material.HONEYCOMB);

    private final BuildPolicy policy;
    private final Set<Material> alwaysAllowed;
    private final LongSupplier clock;
    private final Map<UUID, Long> lastHint = new HashMap<>();

    /**
     * @param policy whether a player may place blocks by hand
     * @param alwaysAllowed blocks anyone may place by hand even when the policy denies it
     * @param clock current time in milliseconds, for the hint's cooldown
     */
    public BuildGuard(BuildPolicy policy, Set<Material> alwaysAllowed, LongSupplier clock) {
        this.policy = policy;
        this.alwaysAllowed = Set.copyOf(alwaysAllowed);
        this.clock = clock;
    }

    @EventHandler(ignoreCancelled = true)
    public void onBlockPlace(BlockPlaceEvent event) {
        // Also covers BlockMultiPlaceEvent (beds), which shares this event's handlers
        guard(event, event.getPlayer(), event.getBlockPlaced().getType());
    }

    @EventHandler(ignoreCancelled = true)
    public void onBucketEmpty(PlayerBucketEmptyEvent event) {
        guard(event, event.getPlayer(), null);
    }

    @EventHandler(ignoreCancelled = true)
    public void onHangingPlace(HangingPlaceEvent event) {
        guard(event, event.getPlayer(), null);
    }

    @EventHandler(ignoreCancelled = true)
    public void onEntityPlace(EntityPlaceEvent event) {
        guard(event, event.getPlayer(), null);
    }

    @EventHandler(ignoreCancelled = true)
    public void onIgnite(BlockIgniteEvent event) {
        guard(event, event.getPlayer(), Material.FIRE);
    }

    @EventHandler(ignoreCancelled = true)
    public void onSignOpen(PlayerOpenSignEvent event) {
        if (event.getCause() != PlayerOpenSignEvent.Cause.PLUGIN) {
            guard(event, event.getPlayer(), event.getSign().getType());
        }
    }

    @EventHandler(ignoreCancelled = true)
    public void onSignChange(SignChangeEvent event) {
        guard(event, event.getPlayer(), event.getBlock().getType());
    }

    /**
     * Not {@code ignoreCancelled}: a click in the air arrives already cancelled, yet the item in
     * hand (a spawn egg) is still used. Only the item is denied, so doors and chests still open.
     */
    @EventHandler
    public void onInteract(PlayerInteractEvent event) {
        if (event.useItemInHand() == Event.Result.DENY || !changesTheWorld(event.getAction(), event.getItem())) {
            return;
        }
        Player player = event.getPlayer();
        if (!policy.canBuildByHand(player)) {
            event.setUseItemInHand(Event.Result.DENY);
            hint(player);
        }
    }

    @EventHandler(ignoreCancelled = true)
    public void onInteractEntity(PlayerInteractEntityEvent event) {
        // A spawn egg used on a mob of its kind spawns a baby
        ItemStack item = event.getPlayer().getInventory().getItem(event.getHand());
        if (isSpawnEgg(item)) {
            guard(event, event.getPlayer(), null);
        }
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent event) {
        lastHint.remove(event.getPlayer().getUniqueId());
    }

    /**
     * Cancels the event if the player may not add this to the world by hand.
     *
     * @param player who did it; null when no player did, and then nothing is cancelled
     * @param block the block it puts into the world, checked against the always-allowed list;
     *              null when it puts no block
     */
    private void guard(Cancellable event, Player player, Material block) {
        if (player == null || policy.canBuildByHand(player)) {
            return;
        }
        if (block != null && alwaysAllowed.contains(block)) {
            return;
        }
        event.setCancelled(true);
        hint(player);
    }

    private static boolean changesTheWorld(Action action, ItemStack item) {
        if (item == null) {
            return false;
        }
        if (isSpawnEgg(item)) {
            return action == Action.RIGHT_CLICK_BLOCK || action == Action.RIGHT_CLICK_AIR;
        }
        Material type = item.getType();
        return action == Action.RIGHT_CLICK_BLOCK && (BLOCK_CHANGING_ITEMS.contains(type)
                || Tag.ITEMS_AXES.isTagged(type) || Tag.ITEMS_HOES.isTagged(type) || Tag.ITEMS_SHOVELS.isTagged(type));
    }

    private static boolean isSpawnEgg(ItemStack item) {
        return item != null && item.getType().name().endsWith("_SPAWN_EGG");
    }

    private void hint(Player player) {
        long now = clock.getAsLong();
        Long last = lastHint.get(player.getUniqueId());
        if (last != null && now - last < HINT_COOLDOWN_MS) {
            return;
        }
        lastHint.put(player.getUniqueId(), now);
        player.sendActionBar(BuildText.hint(player.locale()));
    }
}
