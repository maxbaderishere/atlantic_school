package dev.codingschool.classroom.build;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.LongSupplier;
import net.kyori.adventure.text.Component;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerQuitEvent;

/**
 * The line over the hotbar after a cancelled action. A held button fires the event every tick, so
 * a player gets a hint at most once per {@link #COOLDOWN_MS}, whichever guard sent it.
 */
public final class Hints implements Listener {
    /** How long, in milliseconds, hints stay quiet after one was shown to a player. */
    public static final long COOLDOWN_MS = 2000;

    private final LongSupplier clock;
    private final Map<UUID, Long> lastShown = new HashMap<>();

    /** @param clock current time in milliseconds */
    public Hints(LongSupplier clock) {
        this.clock = clock;
    }

    void show(Player player, Component hint) {
        long now = clock.getAsLong();
        Long last = lastShown.get(player.getUniqueId());
        if (last != null && now - last < COOLDOWN_MS) {
            return;
        }
        lastShown.put(player.getUniqueId(), now);
        player.sendActionBar(hint);
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent event) {
        lastShown.remove(event.getPlayer().getUniqueId());
    }
}
