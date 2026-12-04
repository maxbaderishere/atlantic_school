package dev.codingschool.mcide.build;

import static dev.codingschool.mcide.Locales.pick;

import java.util.Locale;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.NamedTextColor;

/** Texts about building by hand: the hint over the hotbar and the {@code /build} replies, in ru, pt-br or en. */
public final class BuildText {

    private BuildText() {
    }

    /** The line over the hotbar when placing a block by hand was cancelled. */
    public static Component hint(Locale locale) {
        return Component.text(pick(locale,
                "Строить руками сейчас нельзя — строй кодом!",
                "Agora não dá para construir com as mãos — construa com código!",
                "You can't build by hand right now — build with code!"), NamedTextColor.YELLOW);
    }

    /** The message to a player whose mode {@code /build} has just changed. */
    public static Component changed(BuildMode mode, Locale locale) {
        String text = mode == BuildMode.ALLOW
                ? pick(locale, "Стройка руками включена", "Construção com as mãos ligada", "Building by hand is on")
                : pick(locale, "Стройка руками выключена — строй кодом!",
                        "Construção com as mãos desligada — construa com código!",
                        "Building by hand is off — build with code!");
        return Component.text(text, color(mode));
    }

    /**
     * A player's mode, e.g. {@code Steve: стройка руками выключена (по умолчанию)}.
     *
     * @param name the player's name, or null when telling the players about themselves
     * @param byDefault whether the mode comes from the default rather than the player's own flag
     */
    public static Component status(String name, BuildMode mode, boolean byDefault, Locale locale) {
        String state = mode == BuildMode.ALLOW
                ? pick(locale, "стройка руками включена", "construção com as mãos ligada", "building by hand is on")
                : pick(locale, "стройка руками выключена", "construção com as mãos desligada", "building by hand is off");
        if (byDefault) {
            state += pick(locale, " (по умолчанию)", " (padrão)", " (default)");
        }
        if (name == null) {
            return Component.text(capitalize(state), color(mode));
        }
        return Component.text()
                .append(Component.text(name + ": ", NamedTextColor.WHITE))
                .append(Component.text(state, color(mode)))
                .build();
    }

    private static NamedTextColor color(BuildMode mode) {
        return mode == BuildMode.ALLOW ? NamedTextColor.GREEN : NamedTextColor.YELLOW;
    }

    private static String capitalize(String text) {
        return text.substring(0, 1).toUpperCase(Locale.ROOT) + text.substring(1);
    }
}
