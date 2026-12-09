package dev.codingschool.mcide.marks;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class ChunkMarksTest {
    private static final UUID STEVE = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID ALEX = UUID.fromString("33333333-3333-3333-3333-333333333333");

    @Test
    void setsGetsAndClearsOwners() {
        ChunkMarks marks = new ChunkMarks();

        marks.set(1, 64, 2, STEVE);
        marks.set(17, -60, 18, ALEX); // only the low bits of x and z count

        assertEquals(STEVE, marks.get(1, 64, 2));
        assertEquals(ALEX, marks.get(1, -60, 2));
        assertNull(marks.get(1, 65, 2));
        assertTrue(marks.dirty());

        marks.set(1, 64, 2, null);
        marks.set(1, -60, 2, null);
        assertNull(marks.get(1, 64, 2));
        assertTrue(marks.isEmpty());
    }

    @Test
    void settingTheSameOwnerAgainChangesNothing() {
        ChunkMarks marks = new ChunkMarks();
        marks.set(0, 0, 0, STEVE);
        marks.saved();

        marks.set(0, 0, 0, STEVE);
        marks.set(5, 5, 5, null);

        assertFalse(marks.dirty());
    }

    @Test
    void encodesAndDecodesEverySection() {
        ChunkMarks marks = new ChunkMarks();
        for (int x = 0; x < 16; x++) {
            for (int y = -64; y < 320; y += 7) {
                marks.set(x, y, x, (x + y) % 2 == 0 ? STEVE : ALEX);
            }
        }
        marks.set(3, 100, 3, null);

        ChunkMarks read = ChunkMarks.decode(marks.encode());

        for (int x = 0; x < 16; x++) {
            for (int y = -64; y < 320; y++) {
                assertEquals(marks.get(x, y, x), read.get(x, y, x), "at " + x + "," + y);
                assertEquals(marks.get(x, y, 15 - x), read.get(x, y, 15 - x));
            }
        }
        assertFalse(read.dirty());
        assertArrayEquals(marks.encode(), read.encode());
    }

    @Test
    void noMarksEncodeToNothing() {
        ChunkMarks marks = new ChunkMarks();
        marks.set(0, 0, 0, STEVE);
        marks.set(0, 0, 0, null);

        assertNull(marks.encode());
    }

    @Test
    void aWholeSectionOfOnePlayerIsSmall() {
        ChunkMarks marks = new ChunkMarks();
        for (int i = 0; i < 4096; i++) {
            marks.set(i & 15, i >> 8, (i >> 4) & 15, STEVE);
        }

        assertTrue(marks.encode().length < 200, "compressed to " + marks.encode().length + " bytes");
    }

    @Test
    void manyOwnersInOneSectionFitAfterCompaction() {
        ChunkMarks marks = new ChunkMarks();
        // Far more owners than a palette holds, but only one block each at a time
        for (int i = 0; i < 40_000; i++) {
            marks.set(0, 0, 0, new UUID(0, i));
        }
        marks.set(1, 0, 0, STEVE);

        ChunkMarks read = ChunkMarks.decode(marks.encode());
        assertEquals(new UUID(0, 39_999), read.get(0, 0, 0));
        assertEquals(STEVE, read.get(1, 0, 0));
    }

    @Test
    void refusesBrokenData() {
        assertThrows(IllegalArgumentException.class, () -> ChunkMarks.decode(new byte[] {1, 2, 3}));
    }

    @Test
    void clearColumnsRemovesOwnersInTheRangeAtAnyHeightOnly() {
        ChunkMarks marks = new ChunkMarks();
        marks.set(2, -60, 3, STEVE);
        marks.set(5, 200, 5, ALEX);
        marks.set(6, 10, 3, STEVE);   // x outside the range
        marks.set(2, 10, 9, ALEX);    // z outside the range
        marks.saved();

        marks.clearColumns(1, 1, 5, 8);

        assertNull(marks.get(2, -60, 3));
        assertNull(marks.get(5, 200, 5));
        assertEquals(STEVE, marks.get(6, 10, 3));
        assertEquals(ALEX, marks.get(2, 10, 9));
        assertTrue(marks.dirty());
    }

    @Test
    void clearColumnsDropsSectionsLeftEmpty() {
        ChunkMarks marks = new ChunkMarks();
        marks.set(1, 40, 1, STEVE);

        marks.clearColumns(0, 0, 15, 15);

        assertTrue(marks.isEmpty());
        assertNull(marks.encode());
    }
}
