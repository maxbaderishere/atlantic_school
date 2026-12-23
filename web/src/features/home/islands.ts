// The islands of the two editors on the home page.
// x grows to the lower left of the picture, z to the upper left, so the near corner is (max x, min z)
// and the front of a house (min z) looks to the lower right.
import { lampPost, tree } from "../../components/island/props.ts";
import { fill } from "../../components/island/voxels.ts";
import type { IslandScene } from "../../components/island/voxels.ts";

/** McConstructor: the blocks of a program, one under another. */
export const BLOCKS_ISLAND: IslandScene = {
  ground: [
    "..gggggg..",
    ".gggggggg.",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggs",
    "gggggggsss",
    ".ggggssss.",
    "..sssss...",
  ],
  fills: [
    // Aligned at their left end and joined by tabs, as in the editor; the first one has a hat
    fill("purple", [3, 0, 4], [7, 1, 5]),
    fill("blue", [1, 2, 4], [7, 3, 5]),
    fill("blue", [5, 1, 4], [6, 1, 4]),
    fill("yellow", [2, 4, 4], [7, 5, 5]),
    fill("yellow", [5, 3, 4], [6, 3, 4]),
    fill("yellow", [5, 6, 4], [7, 6, 5]),
    ...tree(1, 1, 2),
    ...lampPost(8, 7, 2),
    // A block that waits for its turn
    fill("green", [5, 0, 2], [6, 0, 2]),
  ],
};

/** Python MC: a long blue and yellow snake of blocks between lamps and crystals. */
export const PYTHON_ISLAND: IslandScene = {
  ground: [
    "..gggggg..",
    ".gggggggg.",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "sggggggggg",
    "sssggggggg",
    ".sssggggg.",
    "...ssss...",
  ],
  fills: [
    // From the tail in front, over three bends, to the raised head with its tongue out
    fill("yellow", [7, 0, 2], [8, 0, 2]),
    fill("blue", [5, 0, 2], [6, 0, 2]),
    fill("yellow", [5, 0, 3], [5, 0, 4]),
    fill("blue", [6, 0, 4], [8, 0, 4]),
    fill("yellow", [8, 0, 5], [8, 0, 6]),
    fill("blue", [5, 0, 6], [7, 0, 6]),
    fill("yellow", [2, 0, 6], [4, 0, 6]),
    fill("blue", [2, 0, 5], [2, 1, 5]),
    fill("blue", [1, 2, 3], [3, 4, 5]),
    fill("dark", [1, 3, 3]),
    fill("dark", [3, 3, 3]),
    fill("red", [2, 2, 2]),
    // Crystals
    fill("purple", [6, 0, 8], [6, 3, 8]),
    fill("purple", [5, 0, 8], [5, 1, 8]),
    ...lampPost(7, 8, 2),
  ],
};
