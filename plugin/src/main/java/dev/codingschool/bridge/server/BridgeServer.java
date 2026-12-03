package dev.codingschool.bridge.server;

import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.ActionRegistry;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import dev.codingschool.bridge.protocol.Request;
import dev.codingschool.bridge.protocol.Responses;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.bukkit.Bukkit;
import org.bukkit.plugin.IllegalPluginAccessException;
import org.bukkit.plugin.Plugin;
import org.java_websocket.WebSocket;
import org.java_websocket.exceptions.WebsocketNotConnectedException;
import org.java_websocket.framing.CloseFrame;
import org.java_websocket.handshake.ClientHandshake;
import org.java_websocket.server.WebSocketServer;

/**
 * WebSocket server the API connects to.
 *
 * <p>Messages arrive on the socket thread. The Bukkit API may only be used on the server main
 * thread, so each action is handed to the scheduler and its response is sent from there.
 */
public final class BridgeServer extends WebSocketServer {
    private static final String AUTH_ACTION = "auth";

    private final byte[] token;
    private final ActionRegistry actions;
    private final Plugin plugin;
    private final Logger log;

    public BridgeServer(InetSocketAddress address, String token, ActionRegistry actions, Plugin plugin) {
        super(address);
        this.token = token.getBytes(StandardCharsets.UTF_8);
        this.actions = actions;
        this.plugin = plugin;
        this.log = plugin.getLogger();
        setReuseAddr(true);
    }

    @Override
    public void onStart() {
        log.info("Bridge listening on " + getAddress());
    }

    @Override
    public void onOpen(WebSocket conn, ClientHandshake handshake) {
        conn.setAttachment(Boolean.FALSE);
        log.info("API connected from " + conn.getRemoteSocketAddress());
    }

    @Override
    public void onClose(WebSocket conn, int code, String reason, boolean remote) {
        log.info("API disconnected from " + conn.getRemoteSocketAddress());
    }

    @Override
    public void onMessage(WebSocket conn, String raw) {
        Request request;
        try {
            request = Request.parse(raw);
        } catch (Request.Malformed e) {
            send(conn, Responses.error(e.id(), ErrorCode.BAD_REQUEST, e.getMessage()));
            return;
        }

        if (request.action().equals(AUTH_ACTION)) {
            authenticate(conn, request);
            return;
        }
        if (!Boolean.TRUE.equals(conn.getAttachment())) {
            send(conn, Responses.error(request.id(), ErrorCode.UNAUTHORIZED, "Send the auth action first"));
            return;
        }

        Optional<Action> action = actions.find(request.action());
        if (action.isEmpty()) {
            send(conn, Responses.error(request.id(), ErrorCode.UNKNOWN_ACTION,
                    "Unknown action '" + request.action() + "'"));
            return;
        }

        try {
            Bukkit.getScheduler().runTask(plugin, () -> send(conn, execute(action.get(), request)));
        } catch (IllegalPluginAccessException e) {
            send(conn, Responses.error(request.id(), ErrorCode.INTERNAL_ERROR, "Server is shutting down"));
        }
    }

    @Override
    public void onError(WebSocket conn, Exception ex) {
        if (conn == null) {
            // Errors of the server itself, for example the port is already taken
            log.log(Level.SEVERE, "Bridge server error", ex);
        } else {
            log.log(Level.WARNING, "Connection error from " + conn.getRemoteSocketAddress(), ex);
        }
    }

    private void authenticate(WebSocket conn, Request request) {
        String given;
        try {
            given = new Args(request.args()).getString("token");
        } catch (ActionException e) {
            given = "";
        }
        // Constant-time comparison, so the token cannot be guessed from response times
        if (MessageDigest.isEqual(token, given.getBytes(StandardCharsets.UTF_8))) {
            conn.setAttachment(Boolean.TRUE);
            send(conn, Responses.ok(request.id(), new com.google.gson.JsonObject()));
        } else {
            log.warning("API connection from " + conn.getRemoteSocketAddress() + " sent a wrong token");
            send(conn, Responses.error(request.id(), ErrorCode.UNAUTHORIZED, "Wrong token"));
            conn.close(CloseFrame.POLICY_VALIDATION, "Wrong token");
        }
    }

    /** Runs an action on the main thread and turns its result or failure into a response. */
    private String execute(Action action, Request request) {
        try {
            return Responses.ok(request.id(), action.run(new Args(request.args())));
        } catch (ActionException e) {
            return Responses.error(request.id(), e.code(), e.getMessage());
        } catch (RuntimeException e) {
            log.log(Level.SEVERE, "Action '" + request.action() + "' failed", e);
            return Responses.error(request.id(), ErrorCode.INTERNAL_ERROR, "Internal plugin error");
        }
    }

    private void send(WebSocket conn, String message) {
        try {
            conn.send(message);
        } catch (WebsocketNotConnectedException e) {
            // The API went away before the answer was ready; it will retry on reconnect
        }
    }
}
