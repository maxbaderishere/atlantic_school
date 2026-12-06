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
import org.bukkit.Registry;
import org.bukkit.Sound;
import org.bukkit.SoundCategory;
import org.bukkit.World;

/**
 * {@code world.play_sound}: plays a sound in the centre of a block, like {@code /playsound}; the
 * players nearby hear it, up to 16 blocks away at full volume.
 *
 * <p>{@code volume} is from 0 to 1 (louder would only carry further), {@code pitch} from 0.5 (low)
 * to 2 (high), as in {@code /playsound}.
 */
public final class PlaySoundAction implements Action {
    public static final double MAX_VOLUME = 1.0;
    public static final double MIN_PITCH = 0.5;
    public static final double MAX_PITCH = 2.0;

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        World world = call.world();
        BlockPos pos = call.blockPos("x", "y", "z");
        Blocks.checkHeight(world, pos.y());
        NamespacedKey key = key(args.getString("sound"));
        Sound sound = Registry.SOUNDS.getOrThrow(key);
        double volume = args.optDouble("volume").orElse(MAX_VOLUME);
        if (volume < 0 || volume > MAX_VOLUME) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'volume' must be from 0 to " + MAX_VOLUME);
        }
        double pitch = args.optDouble("pitch").orElse(1.0);
        if (pitch < MIN_PITCH || pitch > MAX_PITCH) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'pitch' must be from " + MIN_PITCH + " to " + MAX_PITCH);
        }

        return Task.instant(() -> {
            Location centre = new Location(world, pos.x() + 0.5, pos.y() + 0.5, pos.z() + 0.5);
            world.playSound(centre, sound, SoundCategory.MASTER, (float) volume, (float) pitch);

            JsonObject result = new JsonObject();
            result.addProperty("world", world.getName());
            BlockPos local = call.workspace().toLocal(pos);
            result.addProperty("x", local.x());
            result.addProperty("y", local.y());
            result.addProperty("z", local.z());
            result.addProperty("sound", key.toString());
            return result;
        });
    }

    /**
     * The key of a known sound, from {@code entity.cat.ambient} or {@code minecraft:entity.cat.ambient}.
     * The answer names the sound by this key: it is the one the sound was found by.
     */
    public static NamespacedKey key(String id) throws ActionException {
        NamespacedKey key = NamespacedKey.fromString(id.strip().toLowerCase(Locale.ROOT));
        if (key == null || Registry.SOUNDS.get(key) == null) {
            throw new ActionException(ErrorCode.UNKNOWN_SOUND, "Unknown sound '" + id + "'");
        }
        return key;
    }
}
