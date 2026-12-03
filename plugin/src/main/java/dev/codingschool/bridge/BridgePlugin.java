package dev.codingschool.bridge;

import dev.codingschool.bridge.actions.ActionRegistry;
import dev.codingschool.bridge.server.BridgeServer;
import java.net.InetSocketAddress;
import org.bukkit.plugin.java.JavaPlugin;

/** Starts the WebSocket bridge for coding_school_api when the server enables the plugin. */
public final class BridgePlugin extends JavaPlugin {
    private static final String TOKEN_ENV = "PLUGIN_TOKEN";

    private BridgeServer server;

    @Override
    public void onEnable() {
        saveDefaultConfig();

        String token = System.getenv(TOKEN_ENV);
        if (token == null || token.isBlank()) {
            token = getConfig().getString("token", "");
        }
        if (token.isBlank()) {
            getLogger().severe("No API token: set " + TOKEN_ENV + " or 'token' in config.yml. Bridge not started.");
            return;
        }

        String host = getConfig().getString("host", "0.0.0.0");
        int port = getConfig().getInt("port", 8765);
        int maxFillBlocks = getConfig().getInt("max-fill-blocks", 32768);

        server = new BridgeServer(new InetSocketAddress(host, port), token,
                ActionRegistry.defaults(maxFillBlocks), this);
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
