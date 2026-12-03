package dev.codingschool.bridge.actions;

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
}
