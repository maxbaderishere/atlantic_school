// The islands of the landing page.
// x grows to the lower left of the picture, z to the upper left, so the near corner is (max x, min z)
// and the front of a house (min z) looks to the lower right.
import { lampPost, tree } from "../../components/island/props.ts";
import { fill } from "../../components/island/voxels.ts";
import type { Fill, IslandScene, Material } from "../../components/island/voxels.ts";

/** The island of the landing page: the program builds the house on its free middle (0..4, 0..4). */
export const HOUSE_ISLAND = {
  origin: [-3, -4],
  ground: [
    "..gggggg..",
    ".gggggggg.",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggs",
    "ggggggggss",
    "sgggggggss",
    ".sssggsss.",
    "..ssssss..",
  ],
  fills: [
    ...tree(-2, 2, 3),
    // Bushes by the wall
    fill("leaves", [6, 0, 0], [6, 0, 1]),
    fill("leaves", [6, 0, 3]),
    ...lampPost(-1, -2),
    // The path from the door to the pier
    fill("sand", [2, -1, -3], [2, -1, -1]),
    fill("planks", [2, -1, -7], [2, -1, -4]),
    fill("log", [2, -2, -7]),
  ],
} as const satisfies IslandScene;

function house(x: number, z: number, wall: Material, roof: Material): Fill[] {
  return [
    fill(wall, [x, 0, z], [x + 2, 1, z + 2]),
    fill("dark", [x + 1, 0, z]),
    fill("glass", [x + 2, 1, z + 1]),
    fill(roof, [x, 2, z], [x + 2, 2, z + 2]),
    fill(roof, [x + 1, 3, z], [x + 1, 3, z + 2]),
  ];
}

const SMALL_GROUND = [".ggggg.", "ggggggg", "ggggggg", "ggggggg", "ggggggs", "sggggss", ".sssss."];

/** What the city gets in each of the six parts of the course, in their order. */
export const COURSE_ISLANDS: readonly IslandScene[] = [
  // The first house
  { ground: SMALL_GROUND, fills: [...house(2, 2, "planks", "red"), fill("stone", [5, 0, 5])] },
  // Lamps and a stage with music
  {
    ground: SMALL_GROUND,
    fills: [
      ...lampPost(1, 5),
      ...lampPost(3, 5),
      ...lampPost(5, 5),
      // The notes go up
      fill("purple", [1, 0, 2], [1, 2, 2]),
      fill("blue", [2, 0, 2], [2, 1, 2]),
      fill("green", [3, 0, 2], [3, 1, 2]),
      fill("yellow", [4, 0, 2]),
      fill("red", [5, 0, 2]),
    ],
  },
  // A bridge between two shores
  {
    ground: ["gg...gg", "ggg.ggg", "ggg.ggg", "gg...gg", "ggg.ggg", "ggs.sgg", "ss...ss"],
    fills: [
      fill("planks", [0, 0, 2], [0, 0, 3]),
      fill("planks", [6, 0, 2], [6, 0, 3]),
      fill("planks", [1, 1, 2], [5, 1, 3]),
      ...lampPost(0, 5),
      ...lampPost(6, 5),
    ],
  },
  // The gates and the gold behind them
  {
    ground: SMALL_GROUND,
    fills: [
      fill("yellow", [2, 0, 4], [4, 1, 4]),
      fill("stone", [0, 0, 3], [6, 2, 3]),
      fill("air", [2, 0, 3], [4, 1, 3]),
      ...[0, 2, 4, 6].map((x) => fill("stone", [x, 3, 3])),
    ],
  },
  // A piglet on its route
  {
    ground: SMALL_GROUND,
    fills: [
      fill("sand", [3, -1, 1], [3, -1, 5]),
      fill("sand", [1, -1, 5], [3, -1, 5]),
      ...[2, 4].flatMap((x) => [fill("pink", [x, 0, 2]), fill("pink", [x, 0, 5])]),
      fill("pink", [2, 1, 2], [4, 2, 5]),
      fill("pink", [2, 1, 1], [4, 3, 2]),
      fill("dark", [2, 3, 1]),
      fill("dark", [4, 3, 1]),
      fill("pink", [3, 2, 0]),
    ],
  },
  // The castle where the guest plays
  {
    ground: SMALL_GROUND,
    fills: [
      fill("white", [1, 0, 1], [5, 1, 5]),
      fill("dark", [3, 0, 1], [3, 1, 1]),
      ...([
        [1, 1],
        [1, 5],
        [5, 1],
        [5, 5],
      ].flatMap(([x = 0, z = 0]) => [
        fill("white", [x, 0, z], [x, 3, z]),
        fill("purple", [x, 4, z]),
      ]) satisfies Fill[]),
      fill("lamp", [3, 2, 3]),
    ],
  },
];

/** The row of lamps of the Python section: the picture's program puts it (lesson 11). */
export const LAMPS_ISLAND: IslandScene = {
  origin: [-1, -6],
  ground: [".ggggggg.", "ggggggggg", "ggggggggg", "ggggggggs", "sssggssss"],
  fills: [0, 2, 4, 6].flatMap((x) => [fill("log", [x, 0, -4]), fill("lamp", [x, 1, -4])]),
};
