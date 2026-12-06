package dev.codingschool.mcide.actions.world.entities;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.world.Blocks;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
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
    public Task start(Args args) throws ActionException {
        World world = args.world();
        BlockPos pos = args.blockPos("x", "y", "z");
        Blocks.checkHeight(world, pos.y());
        int radius = args.optInt("radius").orElse(DEFAULT_RADIUS);
        if (radius < 1 || radius > maxRadius) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'radius' must be from 1 to " + maxRadius);
        }
        String owner = args.owner().orElse(null);

        return Task.instant(() -> {
            Location centre = new Location(world, pos.x() + 0.5, pos.y() + 0.5, pos.z() + 0.5);
            List<Entity> found = owner == null ? List.of()
                    : world.getNearbyEntities(centre, radius, radius, radius).stream()
                            .filter(Entity::isValid)
                            .filter(entity -> owner.equals(
                                    entity.getPersistentDataContainer().get(OwnedEntities.OWNER, PersistentDataType.STRING)))
                            .filter(entity -> entity.getLocation().distanceSquared(centre) <= (double) radius * radius)
                            .sorted(Comparator.comparingDouble(entity -> entity.getLocation().distanceSquared(centre)))
                            .toList();

            JsonArray entities = new JsonArray();
            for (Entity entity : found) {
                Location at = entity.getLocation();
                double[] local = args.workspace().toLocal(at.getX(), at.getY(), at.getZ());
                JsonObject item = new JsonObject();
                item.addProperty("uuid", entity.getUniqueId().toString());
                item.addProperty("entity", entity.getType().getKey().toString());
                item.addProperty("x", local[0]);
                item.addProperty("y", local[1]);
                item.addProperty("z", local[2]);
                entities.add(item);
            }
            JsonObject result = new JsonObject();
            result.add("entities", entities);
            return result;
        });
    }
}
