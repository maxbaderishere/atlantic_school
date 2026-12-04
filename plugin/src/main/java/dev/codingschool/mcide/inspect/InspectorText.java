package dev.codingschool.mcide.inspect;

import java.util.Locale;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.TextComponent;
import net.kyori.adventure.text.format.NamedTextColor;
import net.kyori.adventure.text.format.TextColor;

/** The inspector's texts: the line over the hotbar and the {@code /inspect} replies, in ru, pt-br or en. */
public final class InspectorText {

    private InspectorText() {
    }

    /**
     * The line over the hotbar, e.g. {@code oak_log  x 12  y 64  z -5}. The axes take the colours of
     * the F3 screen; outside the player's workspace the coordinates are grey with a note.
     */
    public static Component line(BlockInfo info, Locale locale) {
        TextComponent.Builder line = Component.text();
        if (info.world() != null) {
            line.append(Component.text(info.world() + ": ", NamedTextColor.GRAY));
        }
        line.append(Component.text(info.id(), NamedTextColor.WHITE));
        line.append(axis("x", info.local().x(), info.inside() ? NamedTextColor.RED : NamedTextColor.GRAY));
        line.append(axis("y", info.local().y(), info.inside() ? NamedTextColor.GREEN : NamedTextColor.GRAY));
        line.append(axis("z", info.local().z(), info.inside() ? NamedTextColor.BLUE : NamedTextColor.GRAY));
        if (!info.inside()) {
            line.append(Component.text("  (" + pick(locale, "вне твоего плота", "fora do seu terreno",
                    "outside your plot") + ")", NamedTextColor.GRAY));
        }
        return line.build();
    }

    /** The reply to {@code /inspect} that turned the inspector on or off. */
    public static Component toggled(boolean on, Locale locale) {
        String text = on
                ? pick(locale, "Инспектор блоков включён: кликни по блоку правой кнопкой пустой рукой",
                        "Inspetor de blocos ligado: clique em um bloco com o botão direito e a mão vazia",
                        "Block inspector on: right-click a block with an empty hand")
                : pick(locale, "Инспектор блоков выключен", "Inspetor de blocos desligado", "Block inspector off");
        return Component.text(text, on ? NamedTextColor.GREEN : NamedTextColor.YELLOW);
    }

    private static Component axis(String name, int value, TextColor color) {
        return Component.text("  " + name + " " + value, color);
    }

    private static String pick(Locale locale, String ru, String pt, String en) {
        return switch (locale.getLanguage()) {
            case "ru" -> ru;
            case "pt" -> pt;
            default -> en;
        };
    }
}
