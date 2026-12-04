package dev.codingschool.mcide;

import java.util.Locale;

/** Picks the text for a player's language: Russian, Brazilian Portuguese, or English for the rest. */
public final class Locales {

    private Locales() {
    }

    /**
     * @param locale the player's locale ({@code player.locale()})
     * @return {@code ru} for Russian, {@code pt} for Portuguese, otherwise {@code en}
     */
    public static String pick(Locale locale, String ru, String pt, String en) {
        return switch (locale.getLanguage()) {
            case "ru" -> ru;
            case "pt" -> pt;
            default -> en;
        };
    }
}
