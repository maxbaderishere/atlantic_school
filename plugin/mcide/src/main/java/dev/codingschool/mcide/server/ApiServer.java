package dev.codingschool.mcide.server;

import java.net.InetSocketAddress;
import java.util.List;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.java_websocket.WebSocket;
import org.java_websocket.exceptions.WebsocketNotConnectedException;
import org.java_websocket.framing.CloseFrame;
import org.java_websocket.handshake.ClientHandshake;
import org.java_websocket.server.WebSocketServer;

/**
 * WebSocket server the API connects to. It only carries messages: {@link RequestHandler} decides
 * what they mean and the task scheduler runs them on the main thread.
 */
public final class ApiServer extends WebSocketServer {
    private final RequestHandler handler;
    private final Logger log;

    public ApiServer(InetSocketAddress address, RequestHandler handler, Logger log) {
        super(address);
        this.handler = handler;
        this.log = log;
        setReuseAddr(true);
    }

    @Override
    public void onStart() {
        log.info("McIde listening for the API on " + getAddress());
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

    /** The connections that have sent the right token; may be called from any thread. */
    public List<Session> authenticatedSessions() {
        return getConnections().stream()
                .filter(conn -> Boolean.TRUE.equals(conn.getAttachment()))
                .<Session>map(SocketSession::new)
                .toList();
    }

    @Override
    public void onMessage(WebSocket conn, String raw) {
        handler.handle(new SocketSession(conn), raw);
    }

    @Override
    public void onError(WebSocket conn, Exception ex) {
        if (conn == null) {
            // Errors of the server itself, for example the port is already taken
            log.log(Level.SEVERE, "McIde server error", ex);
        } else {
            log.log(Level.WARNING, "Connection error from " + conn.getRemoteSocketAddress(), ex);
        }
    }

    /** A WebSocket connection as a {@link Session}; the auth flag lives in its attachment. */
    private record SocketSession(WebSocket conn) implements Session {

        @Override
        public boolean authenticated() {
            return Boolean.TRUE.equals(conn.getAttachment());
        }

        @Override
        public void authenticate() {
            conn.setAttachment(Boolean.TRUE);
        }

        @Override
        public void send(String message) {
            try {
                conn.send(message);
            } catch (WebsocketNotConnectedException e) {
                // The API went away before the answer was ready; it will retry on reconnect
            }
        }

        @Override
        public void reject(String reason) {
            conn.close(CloseFrame.POLICY_VALIDATION, reason);
        }

        @Override
        public String remote() {
            return String.valueOf(conn.getRemoteSocketAddress());
        }
    }
}
