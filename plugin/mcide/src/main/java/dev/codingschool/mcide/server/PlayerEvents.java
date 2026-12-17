package dev.codingschool.mcide.server;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.workspace.BlockPos;
import dev.codingschool.mcide.workspace.PlayerWorkspaces;
import dev.codingschool.mcide.workspace.Workspace;
import java.util.function.Consumer;
import org.bukkit.Location;
import org.bukkit.block.Block;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.event.player.PlayerMoveEvent;
import org.bukkit.event.player.PlayerToggleSneakEvent;
import org.bukkit.inventory.EquipmentSlot;

/** Game actions of the student, observed after Classroom has enforced the plot rules. */
public final class PlayerEvents implements Listener {
    private final PlayerWorkspaces workspaces;
    private final Consumer<String> send;

    public PlayerEvents(PlayerWorkspaces workspaces, Consumer<String> send) {
        this.workspaces = workspaces;
        this.send = send;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onBreak(BlockBreakEvent event) {
        publish(event.getPlayer(), "break", event.getBlock());
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onPlace(BlockPlaceEvent event) {
        publish(event.getPlayer(), "place", event.getBlockPlaced());
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onClick(PlayerInteractEvent event) {
        // Paper can pre-cancel a click on an inert block. The click itself still happened.
        if (event.getAction() == Action.RIGHT_CLICK_BLOCK && event.getHand() == EquipmentSlot.HAND
                && event.getClickedBlock() != null) {
            publish(event.getPlayer(), "click", event.getClickedBlock());
        }
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onSneak(PlayerToggleSneakEvent event) {
        if (event.isSneaking()) {
            publish(event.getPlayer(), "sneak", below(event.getPlayer().getLocation()));
        }
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onMove(PlayerMoveEvent event) {
        Location to = event.getTo();
        Location from = event.getFrom();
        if (to == null || (from.getBlockX() == to.getBlockX() && from.getBlockZ() == to.getBlockZ()
                && from.getY() == to.getY())) {
            return;
        }
        Block floor = below(to);
        if (!floor.getType().isSolid()) {
            return;
        }
        // Full opaque blocks have a flat top. Slabs and other partial blocks need their actual height.
        double top = floor.getType().isOccluding() ? floor.getY() + 1 : floor.getBoundingBox().getMaxY();
        if (Math.abs(to.getY() - top) < 0.001
                && (Math.abs(from.getY() - top) >= 0.001 || !floor.equals(below(from)))) {
            publish(event.getPlayer(), "step", floor);
        }
    }

    private static Block below(Location feet) {
        return feet.clone().subtract(0, 0.001, 0).getBlock();
    }

    private void publish(Player player, String kind, Block block) {
        Workspace area = workspaces.forPlayer(player.getUniqueId());
        if (!area.contains(block.getX(), block.getZ())
                || !area.world().map(block.getWorld().getName()::equals).orElse(false)) {
            return;
        }
        BlockPos pos = area.toLocal(new BlockPos(block.getX(), block.getY(), block.getZ()));
        JsonObject data = new JsonObject();
        data.addProperty("nick", player.getName());
        data.addProperty("kind", kind);
        data.addProperty("x", pos.x());
        data.addProperty("y", pos.y());
        data.addProperty("z", pos.z());
        data.addProperty("block", block.getType().getKey().getKey());
        JsonObject message = new JsonObject();
        message.addProperty("event", "player.action");
        message.add("data", data);
        send.accept(message.toString());
    }
}
