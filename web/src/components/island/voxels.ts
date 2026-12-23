// The islands of the site, as data: a map of the ground and boxes of blocks put on it, like the
// commands of a student's program. IslandPicture draws them.

/** Each has a colour in the theme: --school-voxel-<material>. */
export type Material =
  | "grass"
  | "dirt"
  | "sand"
  | "stone"
  | "planks"
  | "log"
  | "leaves"
  | "glass"
  | "lamp"
  | "white"
  | "red"
  | "blue"
  | "yellow"
  | "green"
  | "purple"
  | "pink"
  | "dark";

export type Point = readonly [x: number, y: number, z: number];

/** A box of blocks, both corners included. */
export interface Fill {
  from: Point;
  to: Point;
  material: Material | "air";
}

export interface Voxel {
  x: number;
  y: number;
  z: number;
  material: Material;
}

export interface IslandScene {
  /**
   * The ground from above, far rows first: "g" grass, "s" sand, "o" stone, "." sea. The last row is
   * z = origin z, the first column x = origin x. Things stand on the ground at y = 0.
   */
  ground: readonly string[];
  /** Where the near left letter of the map is; [0, 0] by default. */
  origin?: readonly [x: number, z: number];
  fills: readonly Fill[];
}

export function blockKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function fill(material: Fill["material"], from: Point, to: Point = from): Fill {
  return { material, from, to };
}

/** The single blocks of the boxes, in the order they are put. */
export function blocksOf(fills: readonly Fill[]): { at: Point; material: Fill["material"] }[] {
  const blocks: { at: Point; material: Fill["material"] }[] = [];
  for (const { from, to, material } of fills) {
    for (let x = from[0]; x <= to[0]; x++) {
      for (let y = from[1]; y <= to[1]; y++) {
        for (let z = from[2]; z <= to[2]; z++) blocks.push({ at: [x, y, z], material });
      }
    }
  }
  return blocks;
}

const GROUND: Record<string, Material> = { g: "grass", s: "sand", o: "stone" };

/** The land of the scene by "x,z": what its top block is. */
export function landOf({ ground, origin = [0, 0] }: IslandScene): Map<string, Voxel> {
  const land = new Map<string, Voxel>();
  ground.forEach((row, index) => {
    const z = origin[1] + ground.length - 1 - index;
    [...row].forEach((letter, column) => {
      const material = GROUND[letter];
      const x = origin[0] + column;
      // Sand lies one block lower: it is the beach
      if (material) land.set(`${x},${z}`, { x, y: material === "sand" ? -2 : -1, z, material });
    });
  });
  return land;
}

/** Every block of the scene: the ground with dirt under the grass, then the boxes. */
export function voxelsOf(scene: IslandScene): Voxel[] {
  const world = new Map<string, Voxel>();
  const put = (voxel: Voxel) => world.set(blockKey(voxel.x, voxel.y, voxel.z), voxel);
  for (const top of landOf(scene).values()) {
    if (top.y === -1) put({ ...top, y: -2, material: top.material === "grass" ? "dirt" : top.material });
    put(top);
  }
  for (const { at, material } of blocksOf(scene.fills)) {
    const [x, y, z] = at;
    if (material === "air") world.delete(blockKey(x, y, z));
    else put({ x, y, z, material });
  }
  return [...world.values()];
}
