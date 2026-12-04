package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;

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
}
