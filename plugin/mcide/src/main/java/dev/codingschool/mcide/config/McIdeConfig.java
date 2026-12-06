package dev.codingschool.mcide.config;

import dev.codingschool.mcide.rules.Ids;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.bukkit.NamespacedKey;
import org.bukkit.configuration.file.FileConfiguration;

/**
 * Settings of the McIde plugin. Each one is read from an environment variable first and from
 * {@code config.yml} if the variable is unset or blank. The environment variables come from
 * {@code .env} through {@code docker-compose.yml}, where the API reads the same limits.
 *
 * @param server where the WebSocket server listens and the token it expects
 * @param limits what one request of a student may do; the API checks the same
 * @param queue  how the students' requests are queued and served
 */
public record McIdeConfig(ServerSettings server, Limits limits, QueueSettings queue) {

    /**
     * Reads the settings.
     *
     * @param yml the plugin's {@code config.yml}, with the jar's file as its defaults
     * @param env the environment variables, {@link Env#system()} outside tests
     * @throws IllegalArgumentException with a readable message if a setting is wrong
     */
    public static McIdeConfig load(FileConfiguration yml, Env env) {
        Reader read = new Reader(yml, env);
        return new McIdeConfig(
                new ServerSettings(
                        read.string("PLUGIN_HOST", "host"),
                        read.positiveInt("PLUGIN_PORT", "port"),
                        read.string("PLUGIN_TOKEN", "token")),
                new Limits(
                        read.positiveInt("MAX_FILL_BLOCKS", "max-fill-blocks"),
                        read.positiveInt("MAX_PLACE_MANY_BLOCKS", "max-place-many-blocks"),
                        read.positiveInt("MAX_MESSAGE_LENGTH", "max-message-length"),
                        read.positiveInt("MAX_ENTITY_NAME_LENGTH", "max-entity-name-length"),
                        read.keys("FORBIDDEN_ENTITIES", "forbidden-entities"),
                        read.positiveInt("MAX_ITEM_COUNT", "max-item-count"),
                        read.keys("FORBIDDEN_ITEMS", "forbidden-items"),
                        read.positiveInt("MAX_PARTICLES", "max-particles"),
                        read.positiveInt("MAX_XP_LEVELS", "max-xp-levels"),
                        read.positiveInt("MAX_EFFECT_SECONDS", "max-effect-seconds"),
                        read.positiveInt("MAX_EFFECT_LEVEL", "max-effect-level"),
                        read.keys("FORBIDDEN_EFFECTS", "forbidden-effects"),
                        read.positiveInt("MAX_ENTITY_RADIUS", "max-entity-radius")),
                new QueueSettings(
                        read.positiveInt("MAX_QUEUE_SIZE", "max-queue-size"),
                        read.positiveInt("MAX_BLOCKS_PER_TICK", "max-blocks-per-tick"),
                        read.positiveInt("BLOCKS_PER_TURN", "blocks-per-turn")));
    }

    /** Reads one setting: its environment variable if set, otherwise its key in the file. */
    private record Reader(FileConfiguration yml, Env env) {

        String string(String variable, String key) {
            String value = env.get(variable);
            if (value != null && !value.isBlank()) {
                return value.strip();
            }
            // No explicit default here: it would hide the defaults from the jar's config.yml,
            // which an older config.yml on the server lacks
            String fromFile = yml.getString(key);
            return fromFile == null ? "" : fromFile;
        }

        int positiveInt(String variable, String key) {
            String value = string(variable, key);
            try {
                int number = Integer.parseInt(value);
                if (number > 0) {
                    return number;
                }
            } catch (NumberFormatException ignored) {
                // reported below
            }
            throw new IllegalArgumentException(
                    "'" + key + "' (" + variable + ") must be a positive integer, got '" + value + "'");
        }

        /** A comma-separated list in the variable ({@code none} for an empty list), or a YAML list in the file. */
        Set<NamespacedKey> keys(String variable, String key) {
            String value = env.get(variable);
            if (value != null && value.strip().equalsIgnoreCase("none")) {
                return Set.of();
            }
            List<String> ids = value != null && !value.isBlank()
                    ? Arrays.asList(value.split(","))
                    : yml.getStringList(key);
            return ids.stream()
                    .map(String::strip)
                    .filter(id -> !id.isEmpty())
                    .map(id -> {
                        NamespacedKey parsed = Ids.key(id);
                        if (parsed == null) {
                            throw new IllegalArgumentException("'" + key + "' (" + variable + "): bad id '" + id + "'");
                        }
                        return parsed;
                    })
                    .collect(Collectors.toUnmodifiableSet());
        }
    }
}
