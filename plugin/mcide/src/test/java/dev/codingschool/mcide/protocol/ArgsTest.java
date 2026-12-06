package dev.codingschool.mcide.protocol;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonParser;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import org.junit.jupiter.api.Test;

/** Arguments are plain JSON: no server is needed to read them. */
class ArgsTest {

    private static Args args(String json) {
        return new Args(JsonParser.parseString(json).getAsJsonObject());
    }

    private static String refusal(org.junit.jupiter.api.function.Executable read) {
        ActionException error = assertThrows(ActionException.class, read);
        assertEquals(ErrorCode.BAD_REQUEST, error.code());
        return error.getMessage();
    }

    @Test
    void anIntegerInRangeIsReadAndOneOutsideIsRefused() throws ActionException {
        assertEquals(-100, args("{\"levels\": -100}").intIn("levels", -100, 100));
        assertEquals("'levels' must be from -100 to 100", refusal(() -> args("{\"levels\": 101}").intIn("levels", -100, 100)));
        assertEquals("'levels' is required", refusal(() -> args("{}").intIn("levels", -100, 100)));
    }

    @Test
    void anOptionalIntegerIsCheckedOnlyWhenGiven() throws ActionException {
        assertTrue(args("{\"count\": null}").optIntIn("count", 1, 64).isEmpty());
        assertEquals(64, args("{\"count\": 64}").optIntIn("count", 1, 64).getAsInt());
        assertEquals("'count' must be from 1 to 64", refusal(() -> args("{\"count\": 0}").optIntIn("count", 1, 64)));
    }

    @Test
    void anOptionalNumberIsCheckedOnlyWhenGiven() throws ActionException {
        assertTrue(args("{}").optDoubleIn("pitch", 0.5, 2.0).isEmpty());
        assertEquals(0.5, args("{\"pitch\": 0.5}").optDoubleIn("pitch", 0.5, 2.0).getAsDouble());
        assertEquals("'pitch' must be from 0.5 to 2.0", refusal(() -> args("{\"pitch\": 2.5}").optDoubleIn("pitch", 0.5, 2.0)));
    }
}
