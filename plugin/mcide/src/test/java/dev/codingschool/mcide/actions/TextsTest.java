package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import org.junit.jupiter.api.Test;

/** Same cases as tests/test_text.py: the API and the plugin must clean text alike. */
class TextsTest {

    @Test
    void dropsFormattingCodes() {
        assertEquals("red bold", Texts.plain("§cred §lbold"));
    }

    @Test
    void turnsControlCharactersIntoSpaces() {
        assertEquals("one two", Texts.plain("one\ntwo"));
    }

    @Test
    void stripsTheResult() {
        assertEquals("hi", Texts.plain("  hi \t"));
    }

    @Test
    void aTrailingSectionSignDisappears() {
        assertEquals("end", Texts.plain("end§"));
    }

    // Texts.visible is the plugin's own check of an argument, not shared with test_text.py

    @Test
    void visibleTextIsReturnedPlain() throws ActionException {
        assertEquals("Hi there", Texts.visible("§4Hi\nthere", "text", 20));
    }

    @Test
    void visibleTextRefusesTooLongOrInvisibleText() {
        ActionException tooLong = assertThrows(ActionException.class, () -> Texts.visible("long", "name", 3));
        ActionException invisible = assertThrows(ActionException.class, () -> Texts.visible("§c ", "name", 3));

        assertEquals(ErrorCode.BAD_REQUEST, tooLong.code());
        assertEquals("'name' must be at most 3 characters", tooLong.getMessage());
        assertEquals("'name' has no visible characters", invisible.getMessage());
    }
}
