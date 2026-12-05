package dev.codingschool.classroom.build;

import java.util.Locale;
import java.util.Optional;

/** Whether a player may place blocks by hand: the value of {@code /build allow|deny} and of the config. */
public enum BuildMode {
    ALLOW,
    DENY;

    /** The word used in commands, the config and the player's data: {@code allow} or {@code deny}. */
    public String id() {
        return name().toLowerCase(Locale.ROOT);
    }

    /**
     * @param text {@code allow} or {@code deny}, any case
     * @return the mode, or empty for any other text (including null)
     */
    public static Optional<BuildMode> parse(String text) {
        if (text == null) {
            return Optional.empty();
        }
        String id = text.strip().toLowerCase(Locale.ROOT);
        for (BuildMode mode : values()) {
            if (mode.id().equals(id)) {
                return Optional.of(mode);
            }
        }
        return Optional.empty();
    }
}
