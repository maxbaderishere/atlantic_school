// The program of the picture on the landing page and the house it builds: the house of lesson 4,
// with the same commands. The picture runs the program, so it never shows what the code would not do.

import { blockKey, blocksOf } from "../../components/island/voxels.ts";
import type { Fill, Material } from "../../components/island/voxels.ts";

export type StepId = "floor" | "walls" | "roof" | "door" | "windows";

/** Each step is a function block of the program. */
export const HOUSE_PROGRAM: readonly { id: StepId; fills: readonly Fill[] }[] = [
  { id: "floor", fills: [{ from: [0, -1, 0], to: [4, -1, 4], material: "planks" }] },
  {
    id: "walls",
    fills: [
      { from: [0, 0, 0], to: [4, 3, 0], material: "planks" },
      { from: [0, 0, 4], to: [4, 3, 4], material: "planks" },
      { from: [0, 0, 1], to: [0, 3, 3], material: "planks" },
      { from: [4, 0, 1], to: [4, 3, 3], material: "planks" },
    ],
  },
  { id: "roof", fills: [{ from: [0, 4, 0], to: [4, 4, 4], material: "planks" }] },
  { id: "door", fills: [{ from: [2, 0, 0], to: [2, 1, 0], material: "air" }] },
  {
    id: "windows",
    fills: [
      { from: [1, 1, 0], to: [1, 1, 0], material: "glass" },
      { from: [3, 1, 0], to: [3, 1, 0], material: "glass" },
    ],
  },
];

/** The single blocks a step changes, from the ground up, so a half-done step looks like building. */
const STEPS = HOUSE_PROGRAM.map((step) => blocksOf(step.fills).sort((a, b) => a.at[1] - b.at[1]));

/**
 * The blocks in the world after the first `steps` steps, by blockKey; all the steps by default.
 * A fraction is a step half done: 1.5 is the floor and the lower half of the walls.
 */
export function buildHouse(steps: number = STEPS.length): Map<string, Material> {
  const house = new Map<string, Material>();
  STEPS.forEach((blocks, index) => {
    const done = Math.min(Math.max(steps - index, 0), 1);
    for (const { at, material } of blocks.slice(0, Math.round(done * blocks.length))) {
      if (material === "air") house.delete(blockKey(...at));
      else house.set(blockKey(...at), material);
    }
  });
  return house;
}
