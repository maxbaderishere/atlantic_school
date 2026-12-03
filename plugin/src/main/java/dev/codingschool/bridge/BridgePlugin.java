package dev.codingschool.bridge;

import dev.codingschool.bridge.actions.ActionRegistry;
import dev.codingschool.bridge.server.BridgeServer;
import java.net.InetSocketAddress;
import org.bukkit.plugin.java.JavaPlugin;

/** Starts the WebSocket bridge for coding_school_api when the server enables the plugin. */
public final class BridgePlugin extends JavaPlugin {
    private BridgeServer server;

    @Override
    public void onEnable() {
        saveDefaultConfig();

        BridgeConfig config;
        try {
            config = BridgeConfig.load(getConfig());
        } catch (IllegalArgumentException e) {
            getLogger().severe("Bad config: " + e.getMessage() + ". Bridge not started.");
            return;
        }
        if (config.token().isBlank()) {
            getLogger().severe("No API token: set PLUGIN_TOKEN or 'token' in config.yml. Bridge not started.");
            return;
        }

        server = new BridgeServer(new InetSocketAddress(config.host(), config.port()), config.token(),
                ActionRegistry.defaults(config), this);
        server.start();
    }

    @Override
    public void onDisable() {
        if (server == null) {
            return;
        }
        try {
            server.stop(1000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        server = null;
    }
}
