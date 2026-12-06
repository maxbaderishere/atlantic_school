package dev.codingschool.mcide.config;

/**
 * The WebSocket server the API connects to.
 *
 * @param host  address the server listens on
 * @param port  port of the server
 * @param token token the API must send in {@code auth}; blank if not set, and then McIde does not start
 */
public record ServerSettings(String host, int port, String token) {
}
