package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.Location;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Mob;
import org.bukkit.persistence.PersistentDataContainer;
import org.bukkit.persistence.PersistentDataType;

/**
 * {@code world.entity_status}: how the walk of one of the student's mobs is going. Answers
 * {@code {"movement": ...}}: {@code walking} while it follows a path; {@code arrived} once it stopped
 * near the target; {@code stuck} if it stopped elsewhere (the game's navigation gives up when something
 * blocks the mob for a few seconds); {@code frozen} if it was frozen on the way; {@code idle} if it has no
 * target. Arrived, stuck and frozen are reported once: the target is forgotten.
 */
public final class EntityStatusAction implements Action {
    /** Longest horizontal distance from the target that still counts as arrived, in blocks. */
    static final double ARRIVED_HORIZONTAL = 1.5;
    /** Longest vertical distance from the target that still counts as arrived, in blocks. */
    static final double ARRIVED_VERTICAL = 2.0;

    private final Navigator navigator;

    /** @param navigator path finding; tests pass a fake one */
    public EntityStatusAction(Navigator navigator) {
        this.navigator = navigator;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Entity entity = OwnedEntities.find(call);
        return Task.instant(() -> {
            JsonObject result = new JsonObject();
            result.addProperty("movement", movement(entity));
            return result;
        });
    }

    private String movement(Entity entity) {
        PersistentDataContainer data = entity.getPersistentDataContainer();
        String target = data.get(OwnedEntities.TARGET, PersistentDataType.STRING);
        if (entity instanceof Mob mob) {
            // A frozen mob keeps its path but never steps along it: without this it would walk forever
            if (target != null && !mob.hasAI()) {
                data.remove(OwnedEntities.TARGET);
                return "frozen";
            }
            if (navigator.walking(mob)) {
                return "walking";
            }
        }
        if (target == null) {
            return "idle";
        }
        data.remove(OwnedEntities.TARGET);
        return arrived(entity.getLocation(), target) ? "arrived" : "stuck";
    }

    private static boolean arrived(Location at, String target) {
        String[] parts = target.split(",");
        double dx = at.getX() - Double.parseDouble(parts[0]);
        double dy = at.getY() - Double.parseDouble(parts[1]);
        double dz = at.getZ() - Double.parseDouble(parts[2]);
        return Math.hypot(dx, dz) <= ARRIVED_HORIZONTAL && Math.abs(dy) <= ARRIVED_VERTICAL;
    }
}
