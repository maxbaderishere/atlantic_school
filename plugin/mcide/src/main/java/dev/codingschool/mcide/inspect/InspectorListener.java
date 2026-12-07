package dev.codingschool.mcide.inspect;

import dev.codingschool.mcide.workspace.BlockPos;
import dev.codingschool.mcide.workspace.PlayerWorkspaces;
import dev.codingschool.mcide.workspace.Workspace;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.LongSupplier;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.block.Block;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.inventory.EquipmentSlot;

/**
 * Shows the id and coordinates of a block over the hotbar when a player right-clicks it with an
 * empty main hand.
 *
 * <p>Only clicks on a block: with an empty hand the client does not tell the server about clicks
 * in the air. The click itself goes on as usual (a door still opens), and a cancelled click is shown
 * too, so a protected block can still be looked at.
 */
public final class InspectorListener implements Listener {
    /** The permission to use the inspector, given to everyone in plugin.yml. */
    public static final String PERMISSION = "mcide.inspect";

    /** Holding the button repeats the click; the same block is not shown again sooner than this. */
    static final long REPEAT_MILLIS = 500;

    private final InspectorSettings settings;
    private final PlayerWorkspaces workspaces;
    private final LongSupplier clock;
    private final Map<UUID, Shown> lastShown = new HashMap<>();

    private record Shown(Location block, long at) {
    }

    /** @param clock current time in milliseconds */
    public InspectorListener(InspectorSettings settings, PlayerWorkspaces workspaces, LongSupplier clock) {
        this.settings = settings;
        this.workspaces = workspaces;
        this.clock = clock;
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onInteract(PlayerInteractEvent event) {
        Player player = event.getPlayer();
        Block block = event.getClickedBlock();
        if (event.getAction() != Action.RIGHT_CLICK_BLOCK || event.getHand() != EquipmentSlot.HAND
                || block == null || !player.getInventory().getItemInMainHand().getType().isAir()
                || !player.hasPermission(PERMISSION) || !settings.isOn(player)) {
            return;
        }

        long now = clock.getAsLong();
        Shown last = lastShown.get(player.getUniqueId());
        if (last != null && last.block().equals(block.getLocation()) && now - last.at() < REPEAT_MILLIS) {
            return;
        }
        lastShown.put(player.getUniqueId(), new Shown(block.getLocation(), now));

        player.sendActionBar(InspectorText.line(describe(block, workspaces.forPlayer(player.getUniqueId())),
                player.locale()));
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent event) {
        lastShown.remove(event.getPlayer().getUniqueId());
    }

    private static BlockInfo describe(Block block, Workspace workspace) {
        boolean mainWorld = block.getWorld().equals(Bukkit.getWorlds().get(0));
        return new BlockInfo(
                BlockInfo.shortId(block.getType().getKey().toString()),
                mainWorld ? null : block.getWorld().getName(),
                workspace.toLocal(new BlockPos(block.getX(), block.getY(), block.getZ())),
                workspace.contains(block.getX(), block.getZ())
                        && workspace.world().map(block.getWorld().getName()::equals).orElse(true));
    }
}
