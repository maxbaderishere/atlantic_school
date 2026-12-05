package dev.codingschool.classroom.build;

import static dev.codingschool.api.Locales.pick;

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

    /** The line over the hotbar when breaking a block by hand was cancelled. */
    public static Component breakHint(Locale locale) {
        return Component.text(pick(locale,
                "Ломать можно только то, что построил ты",
                "Só dá para quebrar o que você construiu",
                "You can only break what you built"), NamedTextColor.YELLOW);
    }

    /** The line over the hotbar when a player tried to build outside their area (someone else's plot). */
    public static Component notYourArea(Locale locale) {
        return Component.text(pick(locale,
                "Здесь строить нельзя — это не твой участок",
                "Aqui não dá para construir — este terreno não é seu",
                "You can't build here — it isn't your plot"), NamedTextColor.YELLOW);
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

    /** {@code /build allow|deny|reset} or another player's status without {@code classroom.build.manage}. */
    public static Component noPermission(Locale locale) {
        return error(pick(locale, "Нет прав менять стройку руками",
                "Sem permissão para mudar a construção com as mãos",
                "You may not change building by hand"));
    }

    /** No online player has this name. */
    public static Component notOnline(String name, Locale locale) {
        return error(pick(locale, "Игрок " + name + " не в сети", "O jogador " + name + " não está online",
                "Player " + name + " is not online"));
    }

    /** The {@code @} selector could not be read. */
    public static Component badSelector(String selector, Locale locale) {
        return error(pick(locale, "Не понял селектор " + selector, "Seletor inválido: " + selector,
                "Bad selector: " + selector));
    }

    /** The selector matched no players. */
    public static Component nobodyMatched(Locale locale) {
        return error(pick(locale, "Ни одного игрока не нашлось", "Nenhum jogador encontrado", "No players found"));
    }

    /** The console, which has no {@code /build} of its own, ran the command without a player. */
    public static Component needTarget(Locale locale) {
        return error(pick(locale, "Укажи игрока: /build <allow|deny|reset|status> <ник>",
                "Indique o jogador: /build <allow|deny|reset|status> <nick>",
                "Name a player: /build <allow|deny|reset|status> <player>"));
    }

    private static Component error(String text) {
        return Component.text(text, NamedTextColor.RED);
    }

    private static NamedTextColor color(BuildMode mode) {
        return mode == BuildMode.ALLOW ? NamedTextColor.GREEN : NamedTextColor.YELLOW;
    }

    private static String capitalize(String text) {
        return text.substring(0, 1).toUpperCase(Locale.ROOT) + text.substring(1);
    }
}
