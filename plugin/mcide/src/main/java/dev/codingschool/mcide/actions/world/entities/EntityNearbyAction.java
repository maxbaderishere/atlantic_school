package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Results;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.rules.Heights;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import java.util.Comparator;
import java.util.List;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.entity.Entity;
import org.bukkit.persistence.PersistentDataType;

/**
 * {@code world.entity_nearby}: lists the student's own entities within a radius of a block, nearest
 * first. Entities of other students, and the ones nobody owns, are never listed.
 */
public final class EntityNearbyAction implements Action {
    /** {@code radius} when absent. */
    public static final int DEFAULT_RADIUS = 16;

    private final int maxRadius;

    /** @param maxRadius largest radius, in blocks ({@code MAX_ENTITY_RADIUS}); the API checks the same limit */
    public EntityNearbyAction(int maxRadius) {
        this.maxRadius = maxRadius;
    }

    @Override
    public Task start(Call call) throws ActionException {
        World world = call.world();
        BlockPos pos = call.blockPos("x", "y", "z");
        Heights.check(world, call.workspace(), pos.y());
        int radius = call.args().optInt("radius").orElse(DEFAULT_RADIUS);
        if (radius < 1 || radius > maxRadius) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'radius' must be from 1 to " + maxRadius);
        }
        String owner = call.owner();

        return Task.instant(() -> {
            Location centre = new Location(world, pos.x() + 0.5, pos.y() + 0.5, pos.z() + 0.5);
            List<Entity> found = world.getNearbyEntities(centre, radius, radius, radius).stream()
                    .filter(Entity::isValid)
                    .filter(entity -> owner.equals(
                            entity.getPersistentDataContainer().get(OwnedEntities.OWNER, PersistentDataType.STRING)))
                    .filter(entity -> entity.getLocation().distanceSquared(centre) <= (double) radius * radius)
                    .sorted(Comparator.comparingDouble(entity -> entity.getLocation().distanceSquared(centre)))
                    .toList();

            JsonArray entities = new JsonArray();
            for (Entity entity : found) {
                JsonObject item = new JsonObject();
                item.addProperty("uuid", entity.getUniqueId().toString());
                item.addProperty("entity", entity.getType().getKey().toString());
                Results.exact(item, call.workspace(), entity.getLocation());
                entities.add(item);
            }
            JsonObject result = new JsonObject();
            result.add("entities", entities);
            return result;
        });
    }
}
