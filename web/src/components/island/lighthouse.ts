// The island with the lighthouse: sign-in and the end of the landing page.
// x grows to the lower left of the picture, z to the upper left, so the near corner is (max x, min z)
// and the front of a house (min z) looks to the lower right.
import { tree } from "./props.ts";
import { fill } from "./voxels.ts";
import type { IslandScene } from "./voxels.ts";

/** The lighthouse of the sign-in page and of the end of the landing page. */
export const LIGHTHOUSE_ISLAND: IslandScene = {
  ground: [
    "...oogg....",
    "..ogggggg..",
    ".oggggggggo",
    "ogggggggggs",
    "oggggggggss",
    "ggggggggss.",
    "sgggggggs..",
    ".sssggss...",
    "...sss.....",
  ],
  fills: [
    // The tower
    fill("stone", [2, 0, 3], [5, 0, 6]),
    ...(["white", "red", "white", "red"] as const).map((material, index) =>
      fill(material, [2, 1 + index * 2, 3], [4, 2 + index * 2, 5]),
    ),
    fill("stone", [5, 0, 3], [5, 0, 6]),
    fill("dark", [3, 1, 3], [3, 2, 3]),
    fill("glass", [3, 5, 3]),
    fill("glass", [4, 6, 4]),
    fill("dark", [1, 9, 2], [5, 9, 6]),
    fill("lamp", [2, 10, 3], [4, 11, 5]),
    fill("red", [1, 12, 2], [5, 12, 6]),
    fill("red", [2, 13, 3], [4, 13, 5]),
    fill("red", [3, 14, 4]),
    // The house of the keeper
    fill("planks", [7, 0, 3], [9, 1, 5]),
    fill("glass", [8, 1, 3]),
    fill("dark", [7, 0, 3]),
    fill("red", [7, 2, 3], [9, 2, 5]),
    fill("red", [8, 3, 3], [8, 3, 5]),
    ...tree(7, 7, 2),
    fill("sand", [3, -1, 1], [3, -1, 2]),
    fill("planks", [4, -1, -4], [4, -1, 0]),
    fill("log", [4, -2, -4]),
  ],
};
