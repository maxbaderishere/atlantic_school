// Things that stand on several islands.
// x grows to the lower left of the picture, z to the upper left, so the near corner is (max x, min z)
// and the front of a house (min z) looks to the lower right.
import { fill } from "./voxels.ts";
import type { Fill } from "./voxels.ts";

export function tree(x: number, z: number, height = 2): Fill[] {
  return [
    fill("log", [x, 0, z], [x, height - 1, z]),
    fill("leaves", [x - 1, height, z - 1], [x + 1, height, z + 1]),
    fill("leaves", [x, height + 1, z]),
  ];
}

export function lampPost(x: number, z: number, height = 2): Fill[] {
  return [fill("log", [x, 0, z], [x, height - 1, z]), fill("lamp", [x, height, z])];
}
