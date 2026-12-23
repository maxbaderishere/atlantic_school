// The picture of the landing page: a McConstructor program and the house it builds on an island, drawn
// from the program itself (house-program.ts). It builds once when it comes into view and again when the
// parent presses Start, as a student does. With reduced motion the house is already there, and Start
// puts whole steps.
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { PlayIcon } from "@heroicons/react/24/solid";
import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX, RefObject } from "react";

import { IslandPicture } from "../../components/island/IslandPicture.tsx";
import { HOUSE_ISLAND } from "./islands.ts";
import { fill } from "../../components/island/voxels.ts";
import type { IslandScene } from "../../components/island/voxels.ts";
import { CATEGORIES } from "../../core/constructor/categories.ts";
import { HOUSE_PROGRAM, buildHouse } from "./house-program.ts";
import type { LandingText } from "./landing-text.ts";

const TOTAL = HOUSE_PROGRAM.length;
const STEP_MS = 800;
const FRAME_MS = 50;

function movesFreely(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches
  );
}

interface Building {
  /** How many steps are done: grows from 0 to all of them, a fraction inside a step. */
  steps: number;
  start: () => void;
}

function useBuilding(picture: RefObject<HTMLElement | null>): Building {
  const [steps, setSteps] = useState(() =>
    movesFreely() && typeof IntersectionObserver === "function" ? 0 : TOTAL,
  );
  const [isRunning, setRunning] = useState(false);
  const waits = steps === 0 && !isRunning;

  useEffect(() => {
    if (!waits || !picture.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setRunning(true);
      },
      { threshold: 0.35 },
    );
    observer.observe(picture.current);
    return () => observer.disconnect();
  }, [waits, picture]);

  useEffect(() => {
    if (!isRunning) return;
    const [every, by] = movesFreely() ? [FRAME_MS, FRAME_MS / STEP_MS] : [STEP_MS, 1];
    const timer = window.setInterval(() => setSteps((done) => Math.min(done + by, TOTAL)), every);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  if (isRunning && steps >= TOTAL) setRunning(false);

  const start = () => {
    setSteps(0);
    setRunning(true);
  };
  return { steps, start };
}

/** The shade in the doorway: from this side only the edge of the wall shows there, so it looks closed. */
const DOORWAY = fill("dark", [2, 0, 0], [2, 1, 0]);
const DOOR_DONE = HOUSE_PROGRAM.findIndex(({ id }) => id === "door") + 1;

/** The island with what the first `steps` steps have built. */
function sceneAt(steps: number): IslandScene {
  const house = [...buildHouse(steps)].map(([key, material]) => {
    const [x = 0, y = 0, z = 0] = key.split(",").map(Number);
    return { from: [x, y, z], to: [x, y, z], material } as const;
  });
  const shade = steps >= DOOR_DONE ? [DOORWAY] : [];
  return { ...HOUSE_ISLAND, fills: [...HOUSE_ISLAND.fills, ...house, ...shade] };
}

export function HousePicture({ text }: { text: LandingText }): JSX.Element {
  const picture = useRef<HTMLDivElement>(null);
  const { steps, start } = useBuilding(picture);
  const scene = useMemo(() => sceneAt(steps), [steps]);
  const phone = useMediaQuery("(max-width: 34rem)");
  const program = <Program text={text} current={steps < TOTAL ? Math.floor(steps) : null} />;
  const island = <IslandPicture scene={scene} label={text.pictureLabel} height={5} />;
  const button = (
    <Button
      variant="run"
      style={{ flexShrink: 0 }}
      label={text.start}
      icon={<Icon icon={PlayIcon} size="sm" />}
      onClick={start}
    />
  );
  // On a phone the program would be too small to read in the corner of the picture
  if (phone) {
    return (
      <VStack ref={picture} gap={3}>
        <HStack gap={3} hAlign="between" vAlign="end">
          <VStack style={{ width: "54%" }}>{program}</VStack>
          {button}
        </HStack>
        {island}
      </VStack>
    );
  }
  return (
    <VStack ref={picture} style={{ position: "relative" }}>
      {/* The program takes the corner of the sea that the island leaves free */}
      <VStack style={{ marginInlineStart: "20%" }}>{island}</VStack>
      <VStack style={{ position: "absolute", insetInlineStart: 0, top: 0, width: "36%" }}>{program}</VStack>
      <VStack style={{ position: "absolute", insetInlineStart: 0, bottom: 0 }}>{button}</VStack>
    </VStack>
  );
}

const mix = (color: string, percent: number, other: string): string =>
  `color-mix(in oklab, ${color} ${percent}%, ${other})`;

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

/** The program as McConstructor shows it; `current` is the step that runs now. */
function Program({ text, current }: { text: LandingText; current: number | null }): JSX.Element {
  const steps = HOUSE_PROGRAM.map((step) => text.programSteps[step.id]);
  const blocks = [text.programStart, ...steps].map((label, index) => ({ label, index }));
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${startWidth(text.programStart) + 4} ${BLOCK.top + blocks.length * BLOCK.height + 8}`}
      width="100%"
      fontSize={BLOCK.text}
      style={{ display: "block", fontFamily: "var(--font-family-body)", fontWeight: 600 }}
    >
      {/* The last block first: the tab of each one lies over the next */}
      {blocks.toReversed().map(({ label, index }) => {
        const colour = categoryColour(index === 0 ? "events" : "functions");
        const isCurrent = current !== null && index === current + 1;
        return (
          <g key={index} transform={`translate(2 ${BLOCK.top + index * BLOCK.height})`}>
            <path
              d={outline(index === 0 ? startWidth(label) : BLOCK.stepWidth, index === 0)}
              fill={colour}
              stroke={isCurrent ? "var(--school-on-sea)" : mix(colour, 60, "white")}
              strokeWidth={isCurrent ? 3 : 1}
            />
            <text x={BLOCK.padding} y={BLOCK.height / 2 + 7} fill="white">
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
