package dev.codingschool.classroom.build;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Locale;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.junit.jupiter.api.Test;

class BuildTextTest {
    private static final Locale RU = Locale.forLanguageTag("ru-RU");
    private static final Locale PT = Locale.forLanguageTag("pt-BR");

    private static String plain(Component component) {
        return PlainTextComponentSerializer.plainText().serialize(component);
    }

    @Test
    void hintTellsToBuildWithCode() {
        assertEquals("Строить руками сейчас нельзя — строй кодом!", plain(BuildText.hint(RU)));
        assertEquals("Agora não dá para construir com as mãos — construa com código!", plain(BuildText.hint(PT)));
        assertEquals("You can't build by hand right now — build with code!", plain(BuildText.hint(Locale.GERMAN)));
    }

    @Test
    void changedTellsThePlayerTheNewMode() {
        assertEquals("Стройка руками выключена — строй кодом!", plain(BuildText.changed(BuildMode.DENY, RU)));
        assertEquals("Стройка руками включена", plain(BuildText.changed(BuildMode.ALLOW, RU)));
        assertEquals("Construção com as mãos ligada", plain(BuildText.changed(BuildMode.ALLOW, PT)));
    }

    @Test
    void ownStatusStartsWithACapital() {
        assertEquals("Стройка руками выключена (по умолчанию)", plain(BuildText.status(null, BuildMode.DENY, true, RU)));
        assertEquals("Construção com as mãos ligada", plain(BuildText.status(null, BuildMode.ALLOW, false, PT)));
    }

    @Test
    void statusOfAnotherPlayerNamesThem() {
        assertEquals("Steve: стройка руками включена", plain(BuildText.status("Steve", BuildMode.ALLOW, false, RU)));
        assertEquals("Steve: building by hand is off (default)",
                plain(BuildText.status("Steve", BuildMode.DENY, true, Locale.ENGLISH)));
    }
}
