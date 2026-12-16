// Colours of the teachers in the admin's calendar: the ones on the screen collide as little as possible.
import { describe, expect, it } from "vitest";

const PALETTE = "../../../src/features/teacher/schedule/teacher-palette.ts";

interface PaletteModule {
  TEACHER_PALETTES: readonly string[];
  paletteAssigner?: (teacherIds: readonly number[]) => (teacherId: number) => string;
}

const load = async (): Promise<PaletteModule> => (await import(/* @vite-ignore */ PALETTE)) as PaletteModule;

describe("palette of the teachers", () => {
  it.fails("cyan is not in it: in the light theme it has the very background of blue", async () => {
    const { TEACHER_PALETTES } = await load();
    expect(TEACHER_PALETTES).not.toContain("cyan");
    expect(new Set(TEACHER_PALETTES).size).toBe(TEACHER_PALETTES.length);
  });

  it.fails("the teachers of the list get different colours up to the size of the palette", async () => {
    const { TEACHER_PALETTES, paletteAssigner } = await load();
    // Ids that all fall on one colour under «id modulo»
    const ids = Array.from({ length: TEACHER_PALETTES.length }, (_, i) => 5 + i * 24);
    const colour = paletteAssigner!(ids);
    expect(new Set(ids.map(colour)).size).toBe(ids.length);
  });

  it.fails("a colour depends on the position in the list of ids, not on the order they come in", async () => {
    const { paletteAssigner } = await load();
    const forward = paletteAssigner!([3, 9, 20]);
    const shuffled = paletteAssigner!([20, 3, 9]);
    for (const id of [3, 9, 20]) {
      expect(shuffled(id)).toBe(forward(id));
    }
    expect(new Set([3, 9, 20].map(forward)).size).toBe(3);
  });

  it.fails("a teacher who is not in the list still gets a colour of the palette", async () => {
    const { TEACHER_PALETTES, paletteAssigner } = await load();
    const colour = paletteAssigner!([1, 2])(99);
    expect(TEACHER_PALETTES).toContain(colour);
  });

  it.fails("more teachers than colours: the colours repeat, the same teacher keeps theirs", async () => {
    const { TEACHER_PALETTES, paletteAssigner } = await load();
    const ids = Array.from({ length: TEACHER_PALETTES.length + 3 }, (_, i) => i + 1);
    const colour = paletteAssigner!(ids);
    expect(ids.map(colour).every((name) => TEACHER_PALETTES.includes(name))).toBe(true);
    expect(colour(1)).toBe(colour(1));
  });
});
