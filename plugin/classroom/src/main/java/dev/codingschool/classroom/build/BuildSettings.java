package dev.codingschool.classroom.build;

import java.util.Optional;
import org.bukkit.NamespacedKey;
import org.bukkit.entity.Player;
import org.bukkit.persistence.PersistentDataContainer;
import org.bukkit.persistence.PersistentDataType;

/**
 * The players' own {@code /build} flags. A flag is kept in the player's data, so it survives relogs
 * and restarts; a player without one gets the server's default ({@code manual-build-default}).
 *
 * <p>The flags set while {@code /build} lived in McIde ({@code mcide:build}) are read too and moved
 * to the current key the first time they are read.
 */
public final class BuildSettings implements BuildPolicy {
    /** Where McIde kept the flag before {@code /build} moved to Classroom. */
    public static final NamespacedKey LEGACY_KEY = new NamespacedKey("mcide", "build");

    private final NamespacedKey key;
    private final NamespacedKey legacyKey;
    private final BuildMode defaultMode;

    /**
     * @param key key of the player data that holds the flag ({@code allow} or {@code deny})
     * @param legacyKey an older key of the flag, moved to {@code key} when read; {@code null} for none
     * @param defaultMode the mode of players without a flag
     */
    public BuildSettings(NamespacedKey key, NamespacedKey legacyKey, BuildMode defaultMode) {
        this.key = key;
        this.legacyKey = legacyKey;
        this.defaultMode = defaultMode;
    }

    /** Settings without an older key. */
    public BuildSettings(NamespacedKey key, BuildMode defaultMode) {
        this(key, null, defaultMode);
    }

    @Override
    public boolean canBuildByHand(Player player) {
        return mode(player) == BuildMode.ALLOW;
    }

    /** The player's mode: the flag if set, otherwise the default. */
    public BuildMode mode(Player player) {
        return flag(player).orElse(defaultMode);
    }

    /** The player's own flag; empty when it is not set, or holds a value this version does not know. */
    public Optional<BuildMode> flag(Player player) {
        moveLegacyFlag(player);
        return BuildMode.parse(player.getPersistentDataContainer().get(key, PersistentDataType.STRING));
    }

    private void moveLegacyFlag(Player player) {
        PersistentDataContainer data = player.getPersistentDataContainer();
        if (legacyKey == null || !data.has(legacyKey)) {
            return;
        }
        String legacy = data.get(legacyKey, PersistentDataType.STRING);
        if (!data.has(key) && legacy != null) {
            data.set(key, PersistentDataType.STRING, legacy);
        }
        data.remove(legacyKey);
    }

    /** Sets the player's flag, which wins over the default. */
    public void set(Player player, BuildMode mode) {
        moveLegacyFlag(player);
        player.getPersistentDataContainer().set(key, PersistentDataType.STRING, mode.id());
    }

    /** Removes the player's flag, so the default applies again. */
    public void reset(Player player) {
        moveLegacyFlag(player);
        player.getPersistentDataContainer().remove(key);
    }
}
