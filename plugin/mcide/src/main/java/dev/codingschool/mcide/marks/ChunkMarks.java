package dev.codingschool.mcide.marks;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.zip.DeflaterOutputStream;
import java.util.zip.InflaterInputStream;

/**
 * The owners of the blocks of one chunk. Kept by section (16×16×16) like Minecraft keeps the blocks
 * themselves: each section has a palette of owners and an index into it for each of its blocks,
 * so a big fill by one player costs one UUID per section. Empty sections are dropped.
 *
 * <p>Coordinates are the block's world coordinates; only their lowest four bits of x and z, and y,
 * pick the place in the chunk. Pure Java, no server needed.
 */
final class ChunkMarks {
    /** Version of {@link #encode()}'s format: the first byte of the data. */
    static final int FORMAT = 1;
    private static final int SECTION_BLOCKS = 16 * 16 * 16;

    private final Map<Integer, Section> sections = new HashMap<>();
    private boolean dirty;

    UUID get(int x, int y, int z) {
        Section section = sections.get(y >> 4);
        return section == null ? null : section.get(index(x, y, z));
    }

    /** Sets or, with {@code null}, removes the owner of a block. */
    void set(int x, int y, int z, UUID owner) {
        int sectionY = y >> 4;
        Section section = sections.get(sectionY);
        if (section == null) {
            if (owner == null) {
                return;
            }
            section = new Section();
            sections.put(sectionY, section);
        }
        if (section.set(index(x, y, z), owner)) {
            dirty = true;
        }
        if (section.isEmpty()) {
            sections.remove(sectionY);
        }
    }

    /**
     * Removes the owners of every block of the columns from {@code (fromX, fromZ)} to {@code (toX, toZ)},
     * at any height. Coordinates as in {@link #set}; the range must lie within this chunk.
     */
    void clearColumns(int fromX, int fromZ, int toX, int toZ) {
        for (Integer sectionY : List.copyOf(sections.keySet())) {
            Section section = sections.get(sectionY);
            for (int y = 0; y < 16; y++) {
                for (int z = fromZ; z <= toZ; z++) {
                    for (int x = fromX; x <= toX; x++) {
                        if (section.set(index(x, y, z), null)) {
                            dirty = true;
                        }
                    }
                }
            }
            if (section.isEmpty()) {
                sections.remove(sectionY);
            }
        }
    }

    boolean isEmpty() {
        return sections.isEmpty();
    }

    /** Whether the marks changed since they were read or last {@linkplain #saved() saved}. */
    boolean dirty() {
        return dirty;
    }

    void saved() {
        dirty = false;
    }

    private static int index(int x, int y, int z) {
        return (y & 15) << 8 | (z & 15) << 4 | (x & 15);
    }

    /** The marks as compressed bytes; {@code null} if there are none. */
    byte[] encode() {
        if (sections.isEmpty()) {
            return null;
        }
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (DataOutputStream out = new DataOutputStream(new DeflaterOutputStream(bytes))) {
            out.writeByte(FORMAT);
            out.writeInt(sections.size());
            for (Map.Entry<Integer, Section> entry : new TreeMap<>(sections).entrySet()) {
                out.writeInt(entry.getKey());
                entry.getValue().write(out);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return bytes.toByteArray();
    }

    /**
     * Reads marks written by {@link #encode()}.
     *
     * @throws IllegalArgumentException if the bytes are not marks of a known format
     */
    static ChunkMarks decode(byte[] data) {
        ChunkMarks marks = new ChunkMarks();
        try (DataInputStream in = new DataInputStream(new InflaterInputStream(new ByteArrayInputStream(data)))) {
            int format = in.readUnsignedByte();
            if (format != FORMAT) {
                throw new IllegalArgumentException("Unknown block marks format " + format);
            }
            int count = in.readInt();
            for (int i = 0; i < count; i++) {
                int sectionY = in.readInt();
                Section section = Section.read(in);
                if (!section.isEmpty()) {
                    marks.sections.put(sectionY, section);
                }
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Broken block marks", e);
        }
        return marks;
    }

    /** One 16×16×16 section: a palette of owners and, per block, 0 (no owner) or palette index + 1. */
    private static final class Section {
        private final List<UUID> palette = new ArrayList<>();
        private final short[] owners = new short[SECTION_BLOCKS];
        private int marked;

        UUID get(int index) {
            int slot = owners[index];
            return slot == 0 ? null : palette.get(slot - 1);
        }

        /** @return whether the block's owner changed */
        boolean set(int index, UUID owner) {
            int slot = owner == null ? 0 : slot(owner);
            int old = owners[index];
            if (old == slot) {
                return false;
            }
            owners[index] = (short) slot;
            if (old == 0) {
                marked++;
            } else if (slot == 0) {
                marked--;
            }
            if (marked == 0) {
                palette.clear();
            }
            return true;
        }

        private int slot(UUID owner) {
            int found = palette.indexOf(owner);
            if (found >= 0) {
                return found + 1;
            }
            if (palette.size() >= Short.MAX_VALUE - 1) {
                compact();
            }
            palette.add(owner);
            return palette.size();
        }

        /** Drops the owners no block refers to any more, renumbering the rest. */
        private void compact() {
            int[] newSlot = new int[palette.size() + 1];
            List<UUID> used = new ArrayList<>();
            for (short slot : owners) {
                if (slot != 0 && newSlot[slot] == 0) {
                    used.add(palette.get(slot - 1));
                    newSlot[slot] = used.size();
                }
            }
            for (int i = 0; i < owners.length; i++) {
                owners[i] = (short) newSlot[owners[i]];
            }
            palette.clear();
            palette.addAll(used);
        }

        boolean isEmpty() {
            return marked == 0;
        }

        void write(DataOutputStream out) throws IOException {
            compact();
            out.writeShort(palette.size());
            for (UUID owner : palette) {
                out.writeLong(owner.getMostSignificantBits());
                out.writeLong(owner.getLeastSignificantBits());
            }
            for (short slot : owners) {
                out.writeShort(slot);
            }
        }

        static Section read(DataInputStream in) throws IOException {
            Section section = new Section();
            int size = in.readUnsignedShort();
            for (int i = 0; i < size; i++) {
                section.palette.add(new UUID(in.readLong(), in.readLong()));
            }
            for (int i = 0; i < SECTION_BLOCKS; i++) {
                short slot = in.readShort();
                if (slot < 0 || slot > size) {
                    throw new IOException("Owner " + slot + " is not in the palette");
                }
                section.owners[i] = slot;
                if (slot != 0) {
                    section.marked++;
                }
            }
            return section;
        }
    }
}
