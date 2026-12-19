// The picture of the landing page: a McConstructor program and the house it builds, drawn from the
// program itself (house-program.ts). It builds once when it comes into view; with reduced motion the
// house is already there.
import { useEffect, useRef, useState } from "react";
import type { JSX, RefObject } from "react";

import { CATEGORIES } from "../../core/constructor/categories.ts";
import { HOUSE_PROGRAM, blockKey, buildHouse } from "./house-program.ts";
import type { Material } from "./house-program.ts";
import type { LandingText } from "./landing-text.ts";

const WIDTH = 660;
const HEIGHT = 440;

const STEP_MS = 800;
const FRAME_MS = 50;

/** How many steps are done: grows from 0 to all of them, a fraction inside a step. */
function useBuilding(picture: RefObject<SVGSVGElement | null>): number {
  const total = HOUSE_PROGRAM.length;
  const [steps, setSteps] = useState(() =>
    typeof window.matchMedia === "function" &&
    typeof IntersectionObserver === "function" &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches
      ? 0
      : total,
  );
  const isDone = steps >= total;
  useEffect(() => {
    if (isDone || !picture.current) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        timer = window.setInterval(
          () => setSteps((done) => Math.min(done + FRAME_MS / STEP_MS, total)),
          FRAME_MS,
        );
      },
      { threshold: 0.35 },
    );
    observer.observe(picture.current);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [isDone, total, picture]);
  return steps;
}

export function HousePicture({ text }: { text: LandingText }): JSX.Element {
  const picture = useRef<SVGSVGElement>(null);
  const steps = useBuilding(picture);
  return (
    <svg
      ref={picture}
      role="img"
      aria-label={text.pictureLabel}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width="100%"
      style={{ display: "block" }}
    >
      <Plot house={buildHouse(steps)} />
      <Program text={text} current={steps < HOUSE_PROGRAM.length ? Math.floor(steps) : null} />
    </svg>
  );
}

// ---- The plot, seen from above its corner x+ z-: the front of the house is on the right ----

type Ground = "grass" | "dirt" | "stone";

const UNIT = 25;
const ORIGIN = { x: 556, y: 236 };
/** The plot around the house, in blocks. */
const PLOT = { from: -2, to: 6 };

const mix = (color: string, percent: number, other: string): string =>
  `color-mix(in oklab, ${color} ${percent}%, ${other})`;

const COLORS: Record<Material | Ground, string> = {
  planks: mix("var(--color-warning)", 62, "var(--color-background-yellow)"),
  glass: mix("var(--color-info)", 45, "white"),
  grass: mix("var(--color-success)", 78, "var(--color-warning)"),
  dirt: mix("var(--color-warning)", 58, "black"),
  stone: "var(--color-border-control)",
};

function point(x: number, y: number, z: number): string {
  return `${ORIGIN.x - (x + z) * UNIT},${ORIGIN.y + ((x - z) * UNIT) / 2 - y * UNIT * 1.12}`;
}

type Side = "top" | "front" | "side";

/** Light from the front: the top is the brightest, the side wall is in the shade. */
const SHADE: Record<Side, number> = { top: 100, front: 86, side: 66 };

/** One face of the box from a to b (b is past the last block). */
function Face({
  side,
  kind,
  from: [x1, y1, z1],
  to: [x2, y2, z2],
}: {
  side: Side;
  kind: Material | Ground;
  from: readonly [number, number, number];
  to: readonly [number, number, number];
}): JSX.Element {
  const corners = {
    top: [point(x1, y2, z1), point(x2, y2, z1), point(x2, y2, z2), point(x1, y2, z2)],
    front: [point(x1, y1, z1), point(x2, y1, z1), point(x2, y2, z1), point(x1, y2, z1)],
    side: [point(x2, y1, z1), point(x2, y1, z2), point(x2, y2, z2), point(x2, y2, z1)],
  }[side];
  const fill = mix(COLORS[kind], SHADE[side], "black");
  return (
    <polygon
      points={corners.join(" ")}
      fill={fill}
      fillOpacity={kind === "glass" ? 0.7 : 1}
      stroke={mix(fill, 82, "black")}
      strokeWidth={0.8}
      strokeLinejoin="round"
    />
  );
}

function Plot({ house }: { house: ReadonlyMap<string, Material> }): JSX.Element {
  const blocks: { x: number; y: number; z: number; kind: Material | Ground }[] = [];
  for (let x = PLOT.from; x <= PLOT.to; x++) {
    for (let z = PLOT.from; z <= PLOT.to; z++) {
      blocks.push({ x, y: -1, z, kind: house.get(blockKey(x, -1, z)) ?? "grass" });
    }
  }
  for (const [key, kind] of house) {
    const [x = 0, y = 0, z = 0] = key.split(",").map(Number);
    if (y >= 0) blocks.push({ x, y, z, kind });
  }
  // Far blocks first: near ones are drawn over them
  blocks.sort((a, b) => a.x - a.z + a.y - (b.x - b.z + b.y));

  const solid = new Set(
    blocks.filter(({ kind }) => kind !== "glass").map(({ x, y, z }) => blockKey(x, y, z)),
  );
  const { from, to } = PLOT;
  return (
    <g>
      {(["stone", "dirt"] as const).map((kind, index) => {
        const box = { from: [from, index - 3, from], to: [to + 1, index - 2, to + 1] } as const;
        return (
          <g key={kind}>
            <Face side="side" kind={kind} {...box} />
            <Face side="front" kind={kind} {...box} />
          </g>
        );
      })}
      {blocks.map(({ x, y, z, kind }) => {
        const box = { from: [x, y, z], to: [x + 1, y + 1, z + 1] } as const;
        return (
          <g key={blockKey(x, y, z)}>
            {solid.has(blockKey(x + 1, y, z)) ? null : <Face side="side" kind={kind} {...box} />}
            {solid.has(blockKey(x, y, z - 1)) ? null : <Face side="front" kind={kind} {...box} />}
            {solid.has(blockKey(x, y + 1, z)) ? null : <Face side="top" kind={kind} {...box} />}
          </g>
        );
      })}
    </g>
  );
}

// ---- The program: the start block and a function block for each step ----

const BLOCK = { height: 50, top: 18, padding: 14, text: 20, stepWidth: 140 };

/** Wide enough for the label: a semibold letter of Inter is about 0.58 of the font size. */
function startWidth(label: string): number {
  return label.length * BLOCK.text * 0.58 + BLOCK.padding * 2;
}

function categoryColour(id: string): string {
  const category = CATEGORIES.find((item) => item.id === id);
  if (!category) throw new Error(`No category "${id}"`);
  return category.colour;
}

/** The outline of a McConstructor block: a hat or a notch on top, the tab for the next one below. */
function outline(width: number, hasHat: boolean): string {
  const { height } = BLOCK;
  const top = hasHat ? "M0 8 C20 -14 72 -14 94 0" : "M4 0 H14 l6 7 h14 l6 -7";
  const start = hasHat ? "V8" : "V4 a4 4 0 0 1 4 -4";
  return `${top} H${width - 4} a4 4 0 0 1 4 4 V${height - 4} a4 4 0 0 1 -4 4 H40 l-6 7 h-14 l-6 -7 H4 a4 4 0 0 1 -4 -4 ${start} Z`;
}

function Program({ text, current }: { text: LandingText; current: number | null }): JSX.Element {
  const steps = HOUSE_PROGRAM.map((step) => text.programSteps[step.id]);
  const blocks = [text.programStart, ...steps].map((label, index) => ({ label, index }));
  return (
    <g style={{ fontFamily: "var(--font-family-body)", fontWeight: 600 }} fontSize={BLOCK.text}>
      {/* The last block first: the tab of each one lies over the next */}
      {blocks.reverse().map(({ label, index }) => {
        const colour = categoryColour(index === 0 ? "events" : "functions");
        const isCurrent = current !== null && index === current + 1;
        return (
          <g key={index} transform={`translate(2 ${BLOCK.top + index * BLOCK.height})`}>
            <path
              d={outline(index === 0 ? startWidth(label) : BLOCK.stepWidth, index === 0)}
              fill={colour}
              stroke={isCurrent ? "var(--color-text-primary)" : mix(colour, 80, "black")}
              strokeWidth={isCurrent ? 2.5 : 1}
            />
            <text x={BLOCK.padding} y={BLOCK.height / 2 + 7} fill="white">
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
