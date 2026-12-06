package dev.codingschool.mcide;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.bukkit.NamespacedKey;
import org.bukkit.configuration.file.FileConfiguration;

/**
 * Settings of the McIde plugin. Each one is read from an environment variable first and from
 * {@code config.yml} if the variable is unset or blank. The environment variables come from
 * {@code .env} through {@code docker-compose.yml}, where the API reads the same limits.
 *
 * @param host                 address the WebSocket server listens on
 * @param port                 port of the WebSocket server
 * @param token                token the API must send in {@code auth}; blank if not set
 * @param maxFillBlocks        most blocks {@code world.fill} may change in one request
 * @param maxPlaceManyBlocks   most blocks {@code world.place_many} takes in one request
 * @param maxMessageLength     longest text {@code player.message} accepts
 * @param maxEntityNameLength  longest mob name {@code world.spawn_entity} accepts
 * @param forbiddenEntities    entity ids {@code world.spawn_entity} refuses, as {@code minecraft:wither}
 * @param maxItemCount         most items {@code player.give} and {@code world.drop_item} hand out in one request
 * @param forbiddenItems       item ids no command hands out, as {@code minecraft:command_block}
 * @param maxParticles         most particles {@code world.spawn_particle} shows in one request
 * @param maxEntityRadius      largest radius of {@code world.entity_nearby}, in blocks
 * @param maxXpLevels          most experience levels {@code player.add_xp} adds or takes away in one request
 * @param maxEffectSeconds     longest potion effect of {@code player.effect}, in seconds
 * @param maxEffectLevel       highest level of a potion effect of {@code player.effect}
 * @param forbiddenEffects     effect ids {@code player.effect} refuses, as {@code minecraft:bad_omen}
 * @param maxQueueSize         most requests of one user waiting or running at once
 * @param maxBlocksPerTick     blocks all users' tasks together may read or change in one tick
 * @param blocksPerTurn        blocks one user's task may use before the next user's turn
 */
public record McIdeConfig(
        String host,
        int port,
        String token,
        int maxFillBlocks,
        int maxPlaceManyBlocks,
        int maxMessageLength,
        int maxEntityNameLength,
        Set<NamespacedKey> forbiddenEntities,
        int maxItemCount,
        Set<NamespacedKey> forbiddenItems,
        int maxParticles,
        int maxEntityRadius,
        int maxXpLevels,
        int maxEffectSeconds,
        int maxEffectLevel,
        Set<NamespacedKey> forbiddenEffects,
        int maxQueueSize,
        int maxBlocksPerTick,
        int blocksPerTurn) {

    /** Reads the settings; throws {@link IllegalArgumentException} with a readable message if one is wrong. */
    public static McIdeConfig load(FileConfiguration yml) {
        return new McIdeConfig(
                string(yml, "PLUGIN_HOST", "host"),
                positiveInt(yml, "PLUGIN_PORT", "port"),
                string(yml, "PLUGIN_TOKEN", "token"),
                positiveInt(yml, "MAX_FILL_BLOCKS", "max-fill-blocks"),
                positiveInt(yml, "MAX_PLACE_MANY_BLOCKS", "max-place-many-blocks"),
                positiveInt(yml, "MAX_MESSAGE_LENGTH", "max-message-length"),
                positiveInt(yml, "MAX_ENTITY_NAME_LENGTH", "max-entity-name-length"),
                keys(yml, "FORBIDDEN_ENTITIES", "forbidden-entities"),
                positiveInt(yml, "MAX_ITEM_COUNT", "max-item-count"),
                keys(yml, "FORBIDDEN_ITEMS", "forbidden-items"),
                positiveInt(yml, "MAX_PARTICLES", "max-particles"),
                positiveInt(yml, "MAX_ENTITY_RADIUS", "max-entity-radius"),
                positiveInt(yml, "MAX_XP_LEVELS", "max-xp-levels"),
                positiveInt(yml, "MAX_EFFECT_SECONDS", "max-effect-seconds"),
                positiveInt(yml, "MAX_EFFECT_LEVEL", "max-effect-level"),
                keys(yml, "FORBIDDEN_EFFECTS", "forbidden-effects"),
                positiveInt(yml, "MAX_QUEUE_SIZE", "max-queue-size"),
                positiveInt(yml, "MAX_BLOCKS_PER_TICK", "max-blocks-per-tick"),
                positiveInt(yml, "BLOCKS_PER_TURN", "blocks-per-turn"));
    }

    private static String string(FileConfiguration yml, String env, String key) {
        String value = System.getenv(env);
        if (value != null && !value.isBlank()) {
            return value.strip();
        }
        // No explicit default here: it would hide the defaults from the jar's config.yml,
        // which an older config.yml on the server lacks
        String fromFile = yml.getString(key);
        return fromFile == null ? "" : fromFile;
    }

    private static int positiveInt(FileConfiguration yml, String env, String key) {
        String value = string(yml, env, key);
        try {
            int number = Integer.parseInt(value);
            if (number > 0) {
                return number;
            }
        } catch (NumberFormatException ignored) {
            // reported below
        }
        throw new IllegalArgumentException(
                "'" + key + "' (" + env + ") must be a positive integer, got '" + value + "'");
    }

    /** A comma-separated list in the variable ({@code none} for an empty list), or a YAML list in the file. */
    private static Set<NamespacedKey> keys(FileConfiguration yml, String env, String key) {
        String value = System.getenv(env);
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
                    NamespacedKey parsed = NamespacedKey.fromString(id.toLowerCase(Locale.ROOT));
                    if (parsed == null) {
                        throw new IllegalArgumentException("'" + key + "' (" + env + "): bad id '" + id + "'");
                    }
                    return parsed;
                })
                .collect(Collectors.toUnmodifiableSet());
    }
}
