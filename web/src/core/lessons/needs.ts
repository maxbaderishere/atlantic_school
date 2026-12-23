// The requirements of a task and their judging by the commands a run has carried out: the world and
// the plugin are not read. docs/PLAN_school_account_tasks.md, group H.
import type { SentCommand } from "../protocol.ts";
import type { Locale } from "../shared/locale.ts";

/** A text that replaces the ready one when the requirement is not met. */
export type NeedText = Readonly<Record<Locale, string>>;

/** One name or several variants of it. */
export type Variants = string | readonly string[];

/** A cell [x, y, z] or a box [x1, y1, z1, x2, y2, z2] with its corners in any order. */
export type Area = readonly number[];

export interface Amount {
  count?: number;
  max?: number;
}

/** Cells where such a block stands at the end of the program; without `block`, any but air. */
export interface BlocksNeed extends Amount {
  block?: Variants;
  in?: readonly Area[];
}

/** How many times such a block was placed, those replaced later too. */
export interface PutNeed extends Amount {
  block: Variants;
}

/** Messages of the program; `contains` is searched in them in order, `without` drops messages. */
export interface ChatNeed extends Amount {
  contains?: readonly Variants[];
  without?: readonly string[];
}

/** Commands such as "world.play_sound" whose arguments include `args`. */
export interface SentNeed extends Amount {
  command: Variants;
  args?: Readonly<Record<string, unknown>>;
}

/** A requirement has exactly one kind. */
export type Need = { text?: NeedText } & (
  { blocks: BlocksNeed } | { put: PutNeed } | { chat: ChatNeed } | { sent: SentNeed }
);

export interface Missing {
  need: Need;
  found: number;
  count: number;
  max?: number;
}

/** Cells of the world looked at when judging; older commands beyond it are not read. */
const MAX_CELLS = 200_000;
const AIR = "air";
/** Makes a cell's key a safe integer: coordinates from -SPAN / 2 to SPAN / 2. */
const SPAN = 2 ** 17;

/** The one way block and item names are compared: no "minecraft:", no "[states]". */
export function plainName(name: unknown): string {
  return String(name)
    .toLowerCase()
    .replace(/\[.*$/s, "")
    .replace(/^minecraft:/, "")
    .trim();
}

function variants(value: Variants): readonly string[] {
  return typeof value === "string" ? [value] : value;
}

function cellKey(x: number, y: number, z: number): number {
  return ((x + SPAN / 2) * SPAN + (y + SPAN / 2)) * SPAN + (z + SPAN / 2);
}

interface Box {
  min: [number, number, number];
  max: [number, number, number];
}

function box(corners: readonly unknown[]): Box {
  const [x1, y1, z1, x2 = x1, y2 = y1, z2 = z1] = corners.map((value) => Math.floor(Number(value)));
  return {
    min: [Math.min(x1!, x2!), Math.min(y1!, y2!), Math.min(z1!, z2!)],
    max: [Math.max(x1!, x2!), Math.max(y1!, y2!), Math.max(z1!, z2!)],
  };
}

/** The cells of `in`, each once. */
export function areaCells(areas: readonly Area[]): ReadonlySet<number> {
  const cells = new Set<number>();
  for (const area of areas) {
    const { min, max } = box(area);
    for (let x = min[0]; x <= max[0]; x++)
      for (let y = min[1]; y <= max[1]; y++)
        for (let z = min[2]; z <= max[2]; z++) cells.add(cellKey(x, y, z));
  }
  return cells;
}

/** Takes a cell and its block; false ends the walk. */
type Visit = (key: number, block: string, keep: boolean) => boolean;

function fillBox(args: Record<string, unknown>): Box {
  return box([args["x1"], args["y1"], args["z1"], args["x2"], args["y2"], args["z2"]]);
}

/** Walks the cells a command wrote, the last written first; false when `visit` ended the walk. */
function walk(command: SentCommand, visit: Visit): boolean {
  if (command.type !== "world") return true;
  const { args } = command;
  const keep = args["mode"] === "keep";
  if (command.name === "place") {
    const { min } = box([args["x"], args["y"], args["z"]]);
    return visit(cellKey(...min), plainName(args["block"]), keep);
  }
  if (command.name === "place_many") {
    const blocks = Array.isArray(args["blocks"]) ? (args["blocks"] as unknown[][]) : [];
    for (let i = blocks.length - 1; i >= 0; i--) {
      const [x, y, z, block] = blocks[i]!;
      const { min } = box([x, y, z]);
      if (!visit(cellKey(...min), plainName(block), keep)) return false;
    }
    return true;
  }
  if (command.name !== "fill") return true;
  const { min, max } = fillBox(args);
  const block = plainName(args["block"]);
  const mode = args["mode"];
  for (let x = min[0]; x <= max[0]; x++) {
    for (let y = min[1]; y <= max[1]; y++) {
      for (let z = min[2]; z <= max[2]; z++) {
        const edge =
          x === min[0] || x === max[0] || y === min[1] || y === max[1] || z === min[2] || z === max[2];
        if (!edge && mode === "outline") continue;
        if (!visit(cellKey(x, y, z), !edge && mode === "hollow" ? AIR : block, keep)) return false;
      }
    }
  }
  return true;
}

/** The blocks the program left: the commands are read from the last, so the first write of a cell wins. */
function finalWorld(commands: readonly SentCommand[]): ReadonlyMap<number, string> {
  const world = new Map<number, string>();
  // "keep" places only into air: it wins unless an older command put a block there.
  const kept = new Map<number, string>();
  let left = MAX_CELLS;
  const visit: Visit = (key, block, keep) => {
    if (!world.has(key)) {
      if (!keep) world.set(key, block === AIR ? (kept.get(key) ?? AIR) : block);
      else if (block !== AIR) kept.set(key, block);
    }
    return --left > 0;
  };
  for (let i = commands.length - 1; i >= 0; i--) {
    if (!walk(commands[i]!, visit)) break;
  }
  for (const [key, block] of kept) if (!world.has(key)) world.set(key, block);
  return world;
}

/** How many times a command placed a block of `wanted`; a fill is counted without walking it. */
function placed(command: SentCommand, wanted: ReadonlySet<string>): number {
  if (command.type !== "world") return 0;
  const { args } = command;
  if (command.name === "place") return wanted.has(plainName(args["block"])) ? 1 : 0;
  if (command.name === "place_many") {
    const blocks = Array.isArray(args["blocks"]) ? (args["blocks"] as unknown[][]) : [];
    return blocks.filter((entry) => wanted.has(plainName(entry[3]))).length;
  }
  if (command.name !== "fill") return 0;
  const { min, max } = fillBox(args);
  const sides = [0, 1, 2].map((axis) => max[axis]! - min[axis]! + 1);
  const volume = sides.reduce((total, side) => total * side, 1);
  const inner = sides.reduce((total, side) => total * Math.max(side - 2, 0), 1);
  const mode = args["mode"];
  const hasBlock = wanted.has(plainName(args["block"]));
  if (mode === "outline") return hasBlock ? volume - inner : 0;
  if (mode === "hollow") return (hasBlock ? volume - inner : 0) + (wanted.has(AIR) ? inner : 0);
  return hasBlock ? volume : 0;
}

function countBlocks(need: BlocksNeed, world: ReadonlyMap<number, string>) {
  const wanted = need.block === undefined ? null : new Set(variants(need.block).map(plainName));
  const matches = (block: string | undefined): boolean =>
    block !== undefined && (wanted === null ? block !== AIR : wanted.has(block));
  const cells = need.in === undefined ? null : areaCells(need.in);
  let found = 0;
  for (const block of cells === null ? world.values() : [...cells].map((key) => world.get(key))) {
    if (matches(block)) found++;
  }
  return { found, count: need.count ?? cells?.size ?? 1 };
}

/** The messages that count: those with none of `without`. */
function messages(need: ChatNeed, commands: readonly SentCommand[]): string[] {
  const without = (need.without ?? []).map((part) => part.toLowerCase());
  return commands
    .filter((command) => command.type === "player" && command.name === "message")
    .map((command) => String(command.args["text"]).toLowerCase())
    .filter((text) => !without.some((part) => text.includes(part)));
}

/** Each element of `contains` is found after the end of the one before it. */
function hasInOrder(text: string, contains: readonly Variants[]): boolean {
  let from = 0;
  for (const element of contains) {
    // The variant that ends first leaves the most text for the next element.
    const ends = variants(element).flatMap((part) => {
      const at = text.indexOf(part.toLowerCase(), from);
      return at < 0 ? [] : [at + part.length];
    });
    if (ends.length === 0) return false;
    from = Math.min(...ends);
  }
  return true;
}

function sameArg(name: string, given: unknown, wanted: unknown): boolean {
  if ((name === "block" || name === "item") && typeof given === "string")
    return plainName(given) === plainName(wanted);
  return JSON.stringify(given) === JSON.stringify(wanted);
}

function countSent(need: SentNeed, commands: readonly SentCommand[]): number {
  const names = new Set(variants(need.command));
  const args = Object.entries(need.args ?? {});
  return commands.filter(
    (command) =>
      names.has(`${command.type}.${command.name}`) &&
      args.every(([name, wanted]) => sameArg(name, command.args[name], wanted)),
  ).length;
}

/**
 * @param needs The requirements of a task, in the order they are told to the student.
 * @param commands What the run has carried out, in order.
 * @returns The first requirement that is not met; null when all are.
 */
export function firstMissing(needs: readonly Need[], commands: readonly SentCommand[]): Missing | null {
  let world: ReadonlyMap<number, string> | null = null;
  for (const need of needs) {
    let found: number;
    let count: number;
    let complete = true;
    let max: number | undefined;
    if ("blocks" in need) {
      world ??= finalWorld(commands);
      ({ found, count } = countBlocks(need.blocks, world));
      max = need.blocks.max;
    } else if ("put" in need) {
      const wanted = new Set(variants(need.put.block).map(plainName));
      found = commands.reduce((total, command) => total + placed(command, wanted), 0);
      count = need.put.count ?? 1;
      max = need.put.max;
    } else if ("chat" in need) {
      const said = messages(need.chat, commands);
      found = said.length;
      count = need.chat.count ?? 1;
      max = need.chat.max;
      complete = hasInOrder(said.join("\n"), need.chat.contains ?? []);
    } else {
      found = countSent(need.sent, commands);
      count = need.sent.count ?? 1;
      max = need.sent.max;
    }
    if (found < count || (max !== undefined && found > max) || !complete) {
      return { need, found, count, ...(max === undefined ? {} : { max }) };
    }
  }
  return null;
}
