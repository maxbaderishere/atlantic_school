package dev.codingschool.mcide.server;

/** One API connection, as {@link RequestHandler} sees it. */
public interface Session {

    /** Whether the connection has sent the right token. */
    boolean authenticated();

    /** Marks the connection as having sent the right token. */
    void authenticate();

    /** Sends a message; may be called from any thread, does nothing if the connection is gone. */
    void send(String message);

    /** Closes the connection after a wrong token. */
    void reject(String reason);

    /** Address of the other side, for the log. */
    String remote();
}
