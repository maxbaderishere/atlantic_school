package dev.codingschool.mcide.server;

import dev.codingschool.mcide.protocol.Events;
import java.util.Collection;
import java.util.function.Supplier;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.plugin.Plugin;

/**
 * Tells the API who joins the server ({@code player.join} event, protocol contract, item 3).
 *
 * <p>A join is sent to every authenticated connection of the API. Joins while the API was not
 * connected are not lost: right after a successful {@code auth} {@link #greet} sends one event
 * for each player online.
 */
public final class PlayerJoins implements Listener {
    private final Plugin plugin;
    private final Supplier<? extends Collection<? extends Session>> sessions;

    public PlayerJoins(Plugin plugin, Supplier<? extends Collection<? extends Session>> sessions) {
        this.plugin = plugin;
        this.sessions = sessions;
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onJoin(PlayerJoinEvent event) {
        String message = Events.playerJoin(event.getPlayer().getUniqueId(), event.getPlayer().getName());
        for (Session session : sessions.get()) {
            session.send(message);
        }
    }

    /** Sends one {@code player.join} per player online to the session; may be called from any thread. */
    public void greet(Session session) {
        plugin.getServer().getScheduler().runTask(plugin, () -> {
            for (Player player : plugin.getServer().getOnlinePlayers()) {
                session.send(Events.playerJoin(player.getUniqueId(), player.getName()));
            }
        });
    }
}
