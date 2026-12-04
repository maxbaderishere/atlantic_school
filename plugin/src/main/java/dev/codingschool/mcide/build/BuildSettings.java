package dev.codingschool.mcide.build;

import java.util.Optional;
import org.bukkit.NamespacedKey;
import org.bukkit.entity.Player;
import org.bukkit.persistence.PersistentDataType;

/**
 * The players' own {@code /build} flags. A flag is kept in the player's data, so it survives relogs
 * and restarts; a player without one gets the server's default ({@code manual-build-default}).
 */
public final class BuildSettings implements BuildPolicy {
    private final NamespacedKey key;
    private final BuildMode defaultMode;

    /**
     * @param key key of the player data that holds the flag ({@code allow} or {@code deny})
     * @param defaultMode the mode of players without a flag
     */
    public BuildSettings(NamespacedKey key, BuildMode defaultMode) {
        this.key = key;
        this.defaultMode = defaultMode;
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
        return BuildMode.parse(player.getPersistentDataContainer().get(key, PersistentDataType.STRING));
    }

    /** Sets the player's flag, which wins over the default. */
    public void set(Player player, BuildMode mode) {
        player.getPersistentDataContainer().set(key, PersistentDataType.STRING, mode.id());
    }

    /** Removes the player's flag, so the default applies again. */
    public void reset(Player player) {
        player.getPersistentDataContainer().remove(key);
    }
}
