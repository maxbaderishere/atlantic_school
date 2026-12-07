package dev.codingschool.mcide.actions.world.entities;

import com.destroystokyo.paper.event.entity.EntityPathfindEvent;
import org.bukkit.entity.Mob;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.persistence.PersistentDataType;

/**
 * Keeps a mob on the walk the student's code sent it on: while it walks there, its own AI (wandering,
 * following food, panic, chasing a player) may not find another path, which would replace the student's
 * one and end the walk short of the target as {@code stuck}. Once the walk is over the AI is free again.
 * <p>{@code entity_move_to} forgets the old target before it finds the new path, so this listener never
 * cancels the path finding of the command itself.
 */
public final class CommandedWalkListener implements Listener {
    private final Navigator navigator;

    /** @param navigator path finding; tells whether the mob still follows a path */
    public CommandedWalkListener(Navigator navigator) {
        this.navigator = navigator;
    }

    @EventHandler(ignoreCancelled = true)
    public void onPathfind(EntityPathfindEvent event) {
        if (event.getEntity() instanceof Mob mob && walksForTheStudent(mob)) {
            event.setCancelled(true);
        }
    }

    private boolean walksForTheStudent(Mob mob) {
        return mob.getPersistentDataContainer().has(OwnedEntities.TARGET, PersistentDataType.STRING)
                && navigator.walking(mob);
    }
}
