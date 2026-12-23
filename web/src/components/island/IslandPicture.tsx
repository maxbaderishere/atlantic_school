// Draws an island of blocks in the sea (voxels.ts), seen from above its corner x+ z-: the front (z-)
// of what stands on it looks to the right. Flat colours of the theme, so the night comes with the
// dark theme. The sea itself is the background of the page.
import { memo, useMemo } from "react";
import type { JSX } from "react";

import { blockKey, landOf, voxelsOf } from "./voxels.ts";
import type { IslandScene, Material, Voxel } from "./voxels.ts";

const UNIT = 24;
const RISE = UNIT * 1.12;
/** The level of the sea: the beach (its top is at -1) stands a little above it. */
const SEA = -1.45;
/** How many blocks of shallow water lie around the land. */
const SHALLOWS = 2;

type Corner = readonly [number, number];
type Side = "top" | "front" | "side";

function project(x: number, y: number, z: number): Corner {
  return [-(x + z) * UNIT, ((x - z) * UNIT) / 2 - y * RISE];
}

function path(corners: readonly Corner[]): string {
  return `M${corners.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
}

/** Light from the front: the top is the brightest, the side is in the shade, blue as the sea. */
const SHADE: Record<Side, number> = { top: 100, front: 84, side: 66 };

/** A lamp shines on every side. */
const LAMP_SHADE: Record<Side, number> = { top: 100, front: 96, side: 90 };

function colour(material: Material, side: Side): string {
  const shade = (material === "lamp" ? LAMP_SHADE : SHADE)[side];
  return `color-mix(in oklab, var(--school-voxel-${material}) ${shade}%, var(--school-voxel-shade))`;
}

function facePath(side: Side, { x, y, z }: Voxel): string {
  const bottom = Math.max(y, SEA);
  const corners = {
    top: [
      project(x, y + 1, z),
      project(x + 1, y + 1, z),
      project(x + 1, y + 1, z + 1),
      project(x, y + 1, z + 1),
    ],
    front: [project(x, bottom, z), project(x + 1, bottom, z), project(x + 1, y + 1, z), project(x, y + 1, z)],
    side: [
      project(x + 1, bottom, z),
      project(x + 1, bottom, z + 1),
      project(x + 1, y + 1, z + 1),
      project(x + 1, y + 1, z),
    ],
  }[side];
  return path(corners);
}

interface Face {
  key: string;
  side: Side;
  material: Material;
  d: string;
}

/** The faces that can be seen, far ones first: near ones are drawn over them. */
function facesOf(voxels: Voxel[]): Face[] {
  const solid = new Set(
    voxels.filter(({ material }) => material !== "glass").map(({ x, y, z }) => blockKey(x, y, z)),
  );
  const faces: Face[] = [];
  for (const voxel of [...voxels].sort((a, b) => a.x - a.z + a.y - (b.x - b.z + b.y))) {
    const { x, y, z, material } = voxel;
    const add = (side: Side) =>
      faces.push({ key: `${blockKey(x, y, z)},${side}`, side, material, d: facePath(side, voxel) });
    if (!solid.has(blockKey(x + 1, y, z))) add("side");
    if (!solid.has(blockKey(x, y, z - 1))) add("front");
    if (!solid.has(blockKey(x, y + 1, z))) add("top");
  }
  return faces;
}

/** The shallow water by its distance from the land: one path for each ring. */
function shallowsOf(land: ReadonlyMap<string, Voxel>): string[] {
  const rings = Array.from({ length: SHALLOWS }, () => new Map<string, string>());
  for (const { x, z } of land.values()) {
    for (let dx = -SHALLOWS; dx <= SHALLOWS; dx++) {
      for (let dz = -SHALLOWS; dz <= SHALLOWS; dz++) {
        const distance = Math.abs(dx) + Math.abs(dz);
        const [cx, cz] = [x + dx, z + dz];
        const tile = path([
          project(cx, SEA, cz),
          project(cx + 1, SEA, cz),
          project(cx + 1, SEA, cz + 1),
          project(cx, SEA, cz + 1),
        ]);
        // A near ring is drawn over a far one, so a tile may be in both
        rings.slice(Math.max(distance, 1) - 1).forEach((ring) => ring.set(`${cx},${cz}`, tile));
      }
    }
  }
  return rings.map((ring) => [...ring.values()].join(""));
}

/** The box of the picture: the shallows around the land and `height` blocks above it. */
function viewBoxOf(land: ReadonlyMap<string, Voxel>, height: number): string {
  const corners = [...land.values()].flatMap(({ x, z }) => [
    project(x - SHALLOWS, SEA, z),
    project(x + 1 + SHALLOWS, SEA, z),
    project(x, SEA, z - SHALLOWS),
    project(x, SEA, z + 1 + SHALLOWS),
    project(x, height, z + 1),
  ]);
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return [left, top, Math.max(...xs) - left, Math.max(...ys) - top].map((n) => n.toFixed(1)).join(" ");
}

export interface IslandPictureProps {
  scene: IslandScene;
  /** What the picture shows; without it the picture is a decoration and screen readers skip it. */
  label?: string;
  /** Room for so many blocks above the ground, the same while the island is being built. */
  height: number;
  testId?: string;
}

export const IslandPicture = memo(function IslandPicture({
  scene,
  label,
  height,
  testId,
}: IslandPictureProps): JSX.Element {
  const { ground, origin } = scene;
  // The land stays while things are built on it
  const { shallows, viewBox } = useMemo(() => {
    const land = landOf({ ground, origin, fills: [] });
    return { shallows: shallowsOf(land), viewBox: viewBoxOf(land, height) };
  }, [ground, origin, height]);
  const faces = useMemo(() => facesOf(voxelsOf(scene)), [scene]);

  return (
    <svg
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      data-testid={testId}
      viewBox={viewBox}
      width="100%"
      height="100%"
      style={{ display: "block" }}
    >
      {shallows
        .map((d, index) => <path key={index} d={d} fill={`var(--school-shallow-${index + 1})`} />)
        .reverse()}
      {faces.map(({ key, side, material, d }) => {
        const fill = colour(material, side);
        return (
          <path
            key={key}
            d={d}
            fill={fill}
            fillOpacity={material === "glass" ? 0.75 : 1}
            stroke={`color-mix(in oklab, ${fill} 88%, var(--school-voxel-shade))`}
            strokeWidth={0.8}
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
});
