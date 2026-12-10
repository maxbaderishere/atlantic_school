package dev.codingschool.mcide.inspect;

import static org.junit.jupiter.api.Assertions.assertEquals;

import dev.codingschool.mcide.workspace.BlockPos;
import java.util.List;
import java.util.Locale;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.NamedTextColor;
import net.kyori.adventure.text.format.TextColor;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.junit.jupiter.api.Test;

class InspectorTextTest {
    private static final Locale RU = Locale.forLanguageTag("ru-RU");
    private static final Locale PT = Locale.forLanguageTag("pt-BR");

    private static String plain(Component component) {
        return PlainTextComponentSerializer.plainText().serialize(component);
    }

    private static List<TextColor> colours(Component component) {
        return component.children().stream().map(Component::color).toList();
    }

    @Test
    void lineShowsIdAndCoordinates() {
        BlockInfo info = new BlockInfo("oak_log", new BlockPos(12, 64, -5), true);

        assertEquals("oak_log  x 12  y 64  z -5", plain(InspectorText.line(info)));
    }

    @Test
    void lineColoursTheAxesInsideThePlot() {
        BlockInfo info = new BlockInfo("stone", new BlockPos(1, 2, 3), true);

        assertEquals(List.of(NamedTextColor.WHITE, NamedTextColor.RED, NamedTextColor.GREEN, NamedTextColor.BLUE),
                colours(InspectorText.line(info)));
    }

    @Test
    void lineGreysTheCoordinatesOutsideThePlotWithoutANote() {
        BlockInfo info = new BlockInfo("stone", new BlockPos(-1, 0, 0), false);
        Component line = InspectorText.line(info);

        assertEquals("stone  x -1  y 0  z 0", plain(line));
        assertEquals(List.of(NamedTextColor.WHITE, NamedTextColor.GRAY, NamedTextColor.GRAY, NamedTextColor.GRAY),
                colours(line));
    }

    @Test
    void shortIdDropsOnlyTheMinecraftNamespace() {
        assertEquals("grass_block", BlockInfo.shortId("minecraft:grass_block"));
        assertEquals("othermod:thing", BlockInfo.shortId("othermod:thing"));
    }

    @Test
    void toggleRepliesInThePlayersLanguage() {
        assertEquals("Инспектор блоков выключен", plain(InspectorText.toggled(false, RU)));
        assertEquals("Inspetor de blocos desligado", plain(InspectorText.toggled(false, PT)));
        assertEquals("Block inspector off", plain(InspectorText.toggled(false, Locale.GERMAN)));
    }
}
