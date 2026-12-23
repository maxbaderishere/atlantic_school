import { describe, expect, it } from "vitest";

import { firstMissing, type Need } from "../../../src/core/lessons/needs.ts";
import type { SentCommand } from "../../../src/core/protocol.ts";

const world = (name: string, args: Record<string, unknown>): SentCommand => ({ type: "world", name, args });
const place = (x: number, y: number, z: number, block: string, mode?: string): SentCommand =>
  world("place", { x, y, z, block, ...(mode ? { mode } : {}) });
const fill = (from: number[], to: number[], block: string, mode?: string): SentCommand =>
  world("fill", {
    x1: from[0],
    y1: from[1],
    z1: from[2],
    x2: to[0],
    y2: to[1],
    z2: to[2],
    block,
    ...(mode ? { mode } : {}),
  });
const say = (text: string): SentCommand => ({ type: "player", name: "message", args: { text } });
const sound = (pitch: number): SentCommand => world("play_sound", { sound: "note", pitch });

const met = (need: Need, commands: SentCommand[]) => firstMissing([need], commands) === null;
const counts = (need: Need, commands: SentCommand[]) => {
  const missing = firstMissing([need], commands);
  return missing && [missing.found, missing.count];
};

describe("blocks", () => {
  const two: Need = {
    blocks: {
      block: "stone",
      in: [
        [0, 0, 0],
        [0, 1, 0],
      ],
    },
  };

  it("needs every cell of in by default", () => {
    expect(counts(two, [place(0, 0, 0, "stone")])).toEqual([1, 2]);
    expect(met(two, [place(0, 0, 0, "stone"), place(0, 1, 0, "stone")])).toBe(true);
  });

  it("judges the block that stands at the end", () => {
    const both = [place(0, 0, 0, "stone"), place(0, 1, 0, "stone")];
    expect(counts(two, [...both, place(0, 1, 0, "glass")])).toEqual([1, 2]);
    expect(met(two, [place(0, 1, 0, "glass"), ...both])).toBe(true);
  });

  it("without a block counts anything but air", () => {
    const any: Need = { blocks: { count: 2 } };
    expect(counts(any, [place(0, 0, 0, "dirt"), place(1, 0, 0, "air")])).toEqual([1, 2]);
    expect(met(any, [place(0, 0, 0, "dirt"), place(1, 0, 0, "glass")])).toBe(true);
  });

  it("takes any of the variants and ignores the prefix and the states", () => {
    const logs: Need = { blocks: { block: ["oak_log", "birch_log"], count: 2 } };
    expect(met(logs, [place(0, 0, 0, "minecraft:oak_log[axis=y]"), place(1, 0, 0, "birch_log")])).toBe(true);
    expect(met(logs, [place(0, 0, 0, "oak_log"), place(1, 0, 0, "stone")])).toBe(false);
  });

  it("reads a fill with its corners in any order", () => {
    const cube: Need = { blocks: { block: "stone", in: [[2, 2, 2, 0, 0, 0]] } };
    expect(met(cube, [fill([2, 0, 2], [0, 2, 0], "stone")])).toBe(true);
    expect(counts(cube, [fill([0, 0, 0], [2, 2, 1], "stone", "replace")])).toEqual([18, 27]);
  });

  it("an outline fills the faces only, a hollow fill empties the inside", () => {
    const inside: Need = { blocks: { block: "stone", in: [[1, 1, 1]] } };
    const air: Need = { blocks: { block: "air", in: [[1, 1, 1]] } };
    const before = fill([0, 0, 0], [2, 2, 2], "stone");
    const faces: Need = { blocks: { block: "glass", count: 26, max: 26 } };

    expect(met(faces, [before, fill([0, 0, 0], [2, 2, 2], "glass", "outline")])).toBe(true);
    expect(met(inside, [before, fill([0, 0, 0], [2, 2, 2], "glass", "outline")])).toBe(true);
    expect(met(faces, [before, fill([0, 0, 0], [2, 2, 2], "glass", "hollow")])).toBe(true);
    expect(met(air, [before, fill([0, 0, 0], [2, 2, 2], "glass", "hollow")])).toBe(true);
  });

  it("keep does not replace a block that stood there", () => {
    const stone: Need = { blocks: { block: "stone", in: [[0, 0, 0]] } };
    expect(met(stone, [place(0, 0, 0, "stone"), place(0, 0, 0, "glass", "keep")])).toBe(true);
    expect(met(stone, [place(0, 0, 0, "air"), place(0, 0, 0, "stone", "keep")])).toBe(true);
    expect(met(stone, [place(0, 0, 0, "stone", "keep"), place(0, 0, 0, "glass", "keep")])).toBe(true);
  });

  it("reads place_many in the order of its list", () => {
    const many = world("place_many", {
      blocks: [
        [0, 0, 0, "glass"],
        [0, 0, 0, "stone"],
        [0, 1, 0, "minecraft:stone"],
      ],
    });
    expect(met(two, [many])).toBe(true);
  });

  it("counts a cell named twice in in once", () => {
    const need: Need = {
      blocks: {
        block: "stone",
        in: [
          [0, 0, 0],
          [0, 0, 0, 0, 1, 0],
        ],
      },
    };
    expect(counts(need, [place(0, 0, 0, "stone")])).toEqual([1, 2]);
  });

  it("can ask for no more than max, or for none at all", () => {
    const none: Need = { blocks: { block: "torch", in: [[1, 0, 0, 3, 0, 0]], count: 0, max: 0 } };
    expect(met(none, [place(0, 0, 0, "torch")])).toBe(true);
    expect(firstMissing([none], [place(2, 0, 0, "torch")])).toMatchObject({ found: 1, count: 0, max: 0 });
    const one: Need = { blocks: { block: "torch", max: 1 } };
    expect(met(one, [fill([0, 0, 0], [1, 0, 0], "torch")])).toBe(false);
  });
});

describe("put", () => {
  const lamp: Need = { put: { block: "glowstone", count: 3 } };

  it("counts every placing, also of blocks replaced later", () => {
    const on = place(0, 0, 0, "glowstone");
    const off = place(0, 0, 0, "blue_wool");
    expect(counts(lamp, [on, off, on])).toEqual([2, 3]);
    expect(met(lamp, [on, off, on, off, on, off])).toBe(true);
  });

  it("counts the blocks of fill and place_many", () => {
    const walls = fill([0, 0, 0], [2, 2, 2], "glowstone", "outline");
    expect(met({ put: { block: "glowstone", count: 26, max: 26 } }, [walls])).toBe(true);
    const hollow = fill([0, 0, 0], [2, 2, 2], "stone", "hollow");
    expect(met({ put: { block: "air", max: 1 } }, [hollow])).toBe(true);
    const many = world("place_many", { blocks: [[0, 0, 0, "glowstone"]] });
    expect(
      met({ put: { block: "glowstone", count: 28 } }, [fill([0, 0, 0], [2, 2, 2], "glowstone"), many]),
    ).toBe(true);
  });
});

describe("chat", () => {
  it("counts the messages", () => {
    expect(counts({ chat: {} }, [])).toEqual([0, 1]);
    expect(met({ chat: { count: 1, max: 1 } }, [say("a")])).toBe(true);
    expect(met({ chat: { count: 1, max: 1 } }, [say("a"), say("b")])).toBe(false);
    expect(met({ chat: { count: 0, max: 0 } }, [say("a")])).toBe(false);
  });

  it("searches the elements of contains in order, without regard to case", () => {
    const need: Need = { chat: { contains: ["One", ["два", "two"], "three"] } };
    expect(met(need, [say("ONE"), say("Two and THREE")])).toBe(true);
    expect(met(need, [say("two"), say("one three")])).toBe(false);
    expect(counts(need, [say("one two")])).toEqual([1, 1]);
  });

  it("looks after the end of the previous element", () => {
    expect(met({ chat: { contains: ["1", "1"] } }, [say("1")])).toBe(false);
    expect(met({ chat: { contains: [["ab", "a"], "b"] } }, [say("ab")])).toBe(true);
  });

  it("does not count a message with a part of without", () => {
    const need: Need = { chat: { contains: ["red"], without: ["_wool"], max: 1 } };
    expect(met(need, [say("red_WOOL"), say("red")])).toBe(true);
    expect(counts(need, [say("red_wool")])).toEqual([0, 1]);
  });
});

describe("sent", () => {
  it("counts the commands of any of the names", () => {
    const need: Need = { sent: { command: ["world.play_sound", "player.play_sound"], count: 2 } };
    expect(counts(need, [sound(1), say("a")])).toEqual([1, 2]);
    expect(met(need, [sound(1), { type: "player", name: "play_sound", args: {} }])).toBe(true);
  });

  it("matches the named arguments", () => {
    const need: Need = { sent: { command: "world.play_sound", args: { pitch: 2 } } };
    expect(met(need, [sound(1)])).toBe(false);
    expect(met(need, [sound(1), sound(2)])).toBe(true);
    const air: Need = { sent: { command: "world.fill", args: { block: "air" } } };
    expect(met(air, [fill([0, 0, 0], [1, 1, 1], "minecraft:air")])).toBe(true);
  });
});

describe("firstMissing", () => {
  it("names the first requirement that is not met, in the order given", () => {
    const needs: Need[] = [{ chat: {} }, { put: { block: "stone" } }, { sent: { command: "world.fill" } }];
    expect(firstMissing(needs, [say("a")])?.need).toBe(needs[1]);
    expect(firstMissing([], [])).toBeNull();
  });

  const big = fill([0, 0, 0], [31, 31, 31], "stone");

  it("does not read commands older than the last 200 000 cells", () => {
    const gold = place(100, 0, 0, "gold_block");
    const need: Need = { blocks: { block: "gold_block" } };
    expect(met(need, [gold, ...Array.from({ length: 6 }, () => big)])).toBe(true);
    expect(met(need, [gold, ...Array.from({ length: 7 }, () => big)])).toBe(false);
  });

  it("judges 200 large fills without walking them all", () => {
    const commands = Array.from({ length: 200 }, () => big);
    const needs: Need[] = [{ blocks: { block: "stone", count: 32768 } }, { put: { block: "stone" } }];
    const started = performance.now();
    expect(firstMissing(needs, commands)).toBeNull();
    // A wide margin for a loaded machine: walking all 6.5 million cells takes far longer.
    expect(performance.now() - started).toBeLessThan(3000);
  });
});
