package dev.codingschool.mcide.actions.world.effects;

import dev.codingschool.mcide.actions.world.Blocks;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import java.util.Locale;
import org.bukkit.Location;
import org.bukkit.NamespacedKey;
import org.bukkit.Particle;
import org.bukkit.Registry;
import org.bukkit.World;

/**
 * {@code world.spawn_particle}: shows particles in the centre of a block, like {@code /particle};
 * every player nearby sees them.
 *
 * <p>Only particles without data can be shown: {@code dust} needs a colour and {@code block} a
 * block, so they are {@code unknown_particle} for now. {@code spread} scatters them over so many
 * blocks along each axis; they do not fly off (speed 0).
 */
public final class SpawnParticleAction implements Action {
    /** Largest {@code spread}, in blocks; the API checks the same. */
    public static final double MAX_SPREAD = 5.0;
    /** {@code spread} when absent. */
    public static final double DEFAULT_SPREAD = 0.5;

    private final int maxCount;

    /** @param maxCount most particles in one request ({@code MAX_PARTICLES}); the API checks the same limit */
    public SpawnParticleAction(int maxCount) {
        this.maxCount = maxCount;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        World world = call.world();
        BlockPos pos = call.blockPos("x", "y", "z");
        Blocks.checkHeight(world, pos.y());
        Particle particle = parse(args.getString("particle"));
        int count = args.optInt("count").orElse(1);
        if (count < 1 || count > maxCount) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'count' must be from 1 to " + maxCount);
        }
        double spread = args.optDouble("spread").orElse(DEFAULT_SPREAD);
        if (spread < 0 || spread > MAX_SPREAD) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'spread' must be from 0 to " + MAX_SPREAD);
        }

        return Task.instant(() -> {
            Location centre = new Location(world, pos.x() + 0.5, pos.y() + 0.5, pos.z() + 0.5);
            world.spawnParticle(particle, centre, count, spread, spread, spread, 0);

            JsonObject result = new JsonObject();
            result.addProperty("world", world.getName());
            BlockPos local = call.workspace().toLocal(pos);
            result.addProperty("x", local.x());
            result.addProperty("y", local.y());
            result.addProperty("z", local.z());
            result.addProperty("particle", particle.getKey().toString());
            result.addProperty("count", count);
            return result;
        });
    }

    /** Parses a particle id, {@code heart} or {@code minecraft:heart}; only particles without data. */
    public static Particle parse(String id) throws ActionException {
        NamespacedKey key = NamespacedKey.fromString(id.strip().toLowerCase(Locale.ROOT));
        Particle particle = key == null ? null : Registry.PARTICLE_TYPE.get(key);
        if (particle == null) {
            throw new ActionException(ErrorCode.UNKNOWN_PARTICLE, "Unknown particle '" + id + "'");
        }
        if (particle.getDataType() != Void.class) {
            throw new ActionException(ErrorCode.UNKNOWN_PARTICLE, "Particle '" + id + "' needs data and cannot be shown");
        }
        return particle;
    }
}
