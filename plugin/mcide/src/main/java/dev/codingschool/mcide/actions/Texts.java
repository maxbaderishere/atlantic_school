package dev.codingschool.mcide.actions;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;

/** Helpers for text that players see: chat messages, mob names. */
public final class Texts {
    private Texts() {
    }

    /**
     * Turns text into plain text: drops legacy formatting codes ({@code §}) and turns control
     * characters such as line breaks into spaces, so it cannot be coloured to look like a server
     * notice or span several lines.
     */
    public static String plain(String text) {
        StringBuilder out = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '§') {
                i++;  // skip the code character that follows
            } else if (Character.isISOControl(c)) {
                out.append(' ');
            } else {
                out.append(c);
            }
        }
        return out.toString().strip();
    }

    /**
     * Checks an argument that players will see and turns it into plain text, see {@link #plain}.
     *
     * @param text      the argument as sent
     * @param name      the argument's name, for the message
     * @param maxLength longest text accepted, counted before it is cleaned; the API checks the same
     * @throws ActionException {@code bad_request} if the text is too long or nothing visible is left
     */
    public static String visible(String text, String name, int maxLength) throws ActionException {
        if (text.length() > maxLength) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'" + name + "' must be at most " + maxLength + " characters");
        }
        String plain = plain(text);
        if (plain.isBlank()) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'" + name + "' has no visible characters");
        }
        return plain;
    }
}
