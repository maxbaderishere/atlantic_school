package dev.codingschool.mcide.inspect;

import org.bukkit.NamespacedKey;
import org.bukkit.entity.Player;
import org.bukkit.persistence.PersistentDataType;

/**
 * Whether a player has the inspector on. It is on by default; turning it off is kept in the
 * player's data, so it survives relogs and restarts.
 */
public final class InspectorSettings {
    private final NamespacedKey offKey;

    /** @param offKey key of the player data that marks the inspector as off */
    public InspectorSettings(NamespacedKey offKey) {
        this.offKey = offKey;
    }

    public boolean isOn(Player player) {
        return !player.getPersistentDataContainer().has(offKey);
    }

    public void setOn(Player player, boolean on) {
        if (on) {
            player.getPersistentDataContainer().remove(offKey);
        } else {
            player.getPersistentDataContainer().set(offKey, PersistentDataType.BOOLEAN, true);
        }
    }
}
