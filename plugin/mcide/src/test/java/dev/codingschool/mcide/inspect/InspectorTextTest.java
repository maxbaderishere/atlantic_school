package dev.codingschool.mcide.inspect;

import static org.junit.jupiter.api.Assertions.assertEquals;

import dev.codingschool.mcide.workspace.BlockPos;
import java.util.Locale;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.junit.jupiter.api.Test;

class InspectorTextTest {
    private static final Locale RU = Locale.forLanguageTag("ru-RU");
    private static final Locale PT = Locale.forLanguageTag("pt-BR");

    private static String plain(Component component) {
        return PlainTextComponentSerializer.plainText().serialize(component);
    }

    @Test
    void lineShowsIdAndCoordinates() {
        BlockInfo info = new BlockInfo("oak_log", null, new BlockPos(12, 64, -5), true);

        assertEquals("oak_log  x 12  y 64  z -5", plain(InspectorText.line(info, RU)));
    }

    @Test
    void lineNamesAWorldOtherThanTheMainOne() {
        BlockInfo info = new BlockInfo("netherrack", "world_nether", new BlockPos(1, 2, 3), true);

        assertEquals("world_nether: netherrack  x 1  y 2  z 3", plain(InspectorText.line(info, RU)));
    }

    @Test
    void lineMarksABlockOutsideThePlayersPlot() {
        BlockInfo info = new BlockInfo("stone", null, new BlockPos(-1, 0, 0), false);

        assertEquals("stone  x -1  y 0  z 0  (вне твоего плота)", plain(InspectorText.line(info, RU)));
        assertEquals("stone  x -1  y 0  z 0  (fora do seu terreno)", plain(InspectorText.line(info, PT)));
        assertEquals("stone  x -1  y 0  z 0  (outside your plot)", plain(InspectorText.line(info, Locale.ENGLISH)));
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
