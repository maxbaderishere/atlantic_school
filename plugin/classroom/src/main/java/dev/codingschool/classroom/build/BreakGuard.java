package dev.codingschool.classroom.build;

import dev.codingschool.api.blocks.BlockOwners;
import org.bukkit.Material;
import org.bukkit.block.Block;
import org.bukkit.entity.ArmorStand;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Player;
import org.bukkit.entity.Projectile;
import org.bukkit.event.Cancellable;
import org.bukkit.event.Event;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.entity.EntityDamageByEntityEvent;
import org.bukkit.event.hanging.HangingBreakByEntityEvent;
import org.bukkit.event.player.PlayerBucketFillEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.event.vehicle.VehicleDestroyEvent;

/**
 * Breaking by hand. Under {@code deny} a player breaks only blocks they or their {@link Crew}
 * placed (by code or by hand): not the world's blocks, and not other players'. Taking a liquid
 * with a bucket and trampling farmland count as breaking. Paintings, frames, armor stands and
 * vehicles are not marked, so under {@code deny} they are not broken at all. Under {@code allow}
 * anything is broken. Outside the player's {@link BuildArea} nothing is, whatever the mode.
 */
public final class BreakGuard implements Listener {
    private final BuildPolicy policy;
    private final BuildArea area;
    private final Crew crew;
    private final BlockOwnership ownership;
    private final Hints hints;

    /**
     * @param policy whether a player may build by hand
     * @param area where a player may build at all
     * @param crew whose blocks a player counts as their own
     * @param owners who placed which block, from McIde
     * @param hints shows the cancelled player why
     */
    public BreakGuard(BuildPolicy policy, BuildArea area, Crew crew,
                      BlockOwners owners, Hints hints) {
        this.policy = policy;
        this.area = area;
        this.crew = crew;
        this.ownership = new BlockOwnership(owners);
        this.hints = hints;
    }

    @EventHandler(ignoreCancelled = true)
    public void onBreak(BlockBreakEvent event) {
        guard(event, event.getPlayer(), event.getBlock());
    }

    @EventHandler(ignoreCancelled = true)
    public void onBucketFill(PlayerBucketFillEvent event) {
        // getBlock() is the liquid the bucket takes
        guard(event, event.getPlayer(), event.getBlock());
    }

    /** Not {@code ignoreCancelled}: a physical action may arrive already cancelled for other reasons. */
    @EventHandler
    public void onTrample(PlayerInteractEvent event) {
        Block block = event.getClickedBlock();
        if (event.getAction() == Action.PHYSICAL && block != null && block.getType() == Material.FARMLAND
                && event.useInteractedBlock() != Event.Result.DENY) {
            if (!mayBreak(event.getPlayer(), block)) {
                event.setUseInteractedBlock(Event.Result.DENY);
                event.setCancelled(true);
            }
        }
    }

    @EventHandler(ignoreCancelled = true)
    public void onHangingBreak(HangingBreakByEntityEvent event) {
        guardEntity(event, player(event.getRemover()));
    }

    @EventHandler(ignoreCancelled = true)
    public void onArmorStandHit(EntityDamageByEntityEvent event) {
        if (event.getEntity() instanceof ArmorStand) {
            guardEntity(event, player(event.getDamager()));
        }
    }

    @EventHandler(ignoreCancelled = true)
    public void onVehicleDestroy(VehicleDestroyEvent event) {
        guardEntity(event, player(event.getAttacker()));
    }

    private void guard(Cancellable event, Player player, Block block) {
        if (!mayBreak(player, block)) {
            event.setCancelled(true);
            hints.show(player, area.mayBuildAt(player, block)
                    ? BuildText.breakHint(player.locale())
                    : BuildText.notYourArea(player.locale()));
        }
    }

    private boolean mayBreak(Player player, Block block) {
        if (!area.mayBuildAt(player, block)) {
            return false;
        }
        if (policy.canBuildByHand(player)) {
            return true;
        }
        return ownership.ownerOf(block).map(crew.of(player)::contains).orElse(false);
    }

    private void guardEntity(Cancellable event, Player player) {
        if (player != null && !policy.canBuildByHand(player)) {
            event.setCancelled(true);
            hints.show(player, BuildText.breakHint(player.locale()));
        }
    }

    /** The player behind a hit: the entity itself, or who shot the arrow. */
    private static Player player(Entity entity) {
        if (entity instanceof Player player) {
            return player;
        }
        if (entity instanceof Projectile projectile && projectile.getShooter() instanceof Player shooter) {
            return shooter;
        }
        return null;
    }
}
