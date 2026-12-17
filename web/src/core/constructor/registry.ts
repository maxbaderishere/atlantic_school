// All blocks of McConstructor, from blocks/index.js, and their installation into Blockly.
// Nothing here knows a block by its type: definitions, generators, texts and the toolbox all
// come from the block modules.

import type * as BlocklyModule from "blockly";
import type { Order, PythonGenerator } from "blockly/python";

import { CATEGORIES } from "./categories.ts";
import { createHelpers } from "./generator-helpers.ts";
import { STEP, configureGenerator, generateProgram } from "./program.ts";
import type { Program } from "./program.ts";
import * as modules from "./blocks/index.ts";
import type { BlockDescriptor, BlocklyJson } from "./define.ts";
import type { Locale } from "../shared/locale.ts";

const categoryOrder = new Map(CATEGORIES.map((category) => [category.id, category.order]));

/** Every block, by category, then by order. */
export const BLOCKS: readonly Readonly<BlockDescriptor>[] = Object.freeze(
  Object.values(modules)
    .flat()
    .sort(
      (a, b) =>
        (categoryOrder.get(a.category) ?? 0) - (categoryOrder.get(b.category) ?? 0) || a.order - b.order,
    ),
);

export const BLOCK_BY_TYPE: ReadonlyMap<string, Readonly<BlockDescriptor>> = new Map(
  BLOCKS.map((block) => [block.type, block]),
);

/** Types of the blocks a program starts at. */
export const ENTRY_TYPES: ReadonlySet<string> = new Set(
  BLOCKS.filter((block) => block.entry).map((block) => block.type),
);

const REPEATING_TYPES = new Set(
  BLOCKS.filter((block) => block.entry === "repeat").map((block) => block.type),
);

/** Types of the blocks that lie apart and define what the scripts use (functions). */
export const TOP_LEVEL_TYPES: ReadonlySet<string> = new Set(
  BLOCKS.filter((block) => block.topLevel).map((block) => block.type),
);

/** What Blockly gives, in the browser or in Node. */
export interface BlocklyKit {
  Blockly: typeof BlocklyModule;
  /** Blockly's `pythonGenerator`. */
  generator: PythonGenerator;
  /** Blockly's Python `Order`. */
  Order: typeof Order;
}

/**
 * Defines every block in Blockly again, in another language: texts, dropdowns of the language,
 * tooltips. Generators are left as they are. Blockly's own texts for the language must be set
 * first (Blockly.setLocale): some blocks' messages replace Blockly's. Blocks created after it
 * have the new texts; blocks already in a workspace keep theirs until they are loaded again.
 * A built-in block with `afterInit` is changed after its own `init`; the blocks a category lists
 * in `hide` are removed from Blockly, so its dynamic flyout does not show them.
 */
export function localizeBlocks({ Blockly }: BlocklyKit, locale: Locale): void {
  const colours = new Map(CATEGORIES.map((category) => [category.id, category.colour]));

  for (const block of BLOCKS) {
    Object.assign(Blockly.Msg, block.messages?.[locale]);
    const definition =
      typeof block.definition === "function" ? block.definition({ locale }) : block.definition;
    if (definition) {
      // Without this Blockly warns that the definition overwrites the previous one.
      delete (Blockly.Blocks as Record<string, unknown>)[block.type];
      // Not defineBlocksWithJsonArray: it gives every block the same JSON object, and Blockly's
      // jsonInit takes `style.hat` out of it, so only the first block of a type would get its hat.
      const json = {
        colour: colours.get(block.category),
        tooltip: block.docs[locale]?.description,
        ...structuredClone(definition),
        type: block.type,
      };
      (Blockly.Blocks as Record<string, unknown>)[block.type] = {
        init(this: BlocklyModule.Block) {
          this.jsonInit(structuredClone(json));
        },
      };
    } else if (block.builtin) {
      recolourBuiltin(Blockly, block.type, colours.get(block.category));
      if (block.afterInit) {
        tuneBuiltin(Blockly, block.type, block.afterInit);
      }
    }
  }
  for (const category of CATEGORIES) {
    for (const type of category.hide ?? []) {
      delete (Blockly.Blocks as Record<string, unknown>)[type];
    }
  }
}

/** Generators already tuned by installBlocks. */
const tuned = new WeakSet<PythonGenerator>();

/**
 * Defines every block in Blockly, in one language, and tunes the Python generator.
 * Blockly's own texts for the language must already be loaded. A second call only changes
 * the language (localizeBlocks): the generators are tuned once.
 */
export function installBlocks(kit: BlocklyKit, locale: Locale): void {
  localizeBlocks(kit, locale);
  const { Blockly, generator, Order } = kit;
  if (tuned.has(generator)) {
    return;
  }
  tuned.add(generator);
  const helpers = createHelpers(generator, Order);

  for (const block of BLOCKS) {
    const definition =
      typeof block.definition === "function" ? block.definition({ locale }) : block.definition;
    const blockGenerator = block.generator;
    if (blockGenerator) {
      const builtin = generator.forBlock[block.type];
      const steps = isCommand(block, definition);
      generator.forBlock[block.type] = (b) => {
        const code = blockGenerator(b, {
          ...helpers,
          builtin: () => builtin!.call(generator, b, generator) as string | [string, number],
        });
        return steps ? `${String(code)}${STEP}` : code;
      };
    }
  }
  configureGenerator(
    Blockly,
    generator,
    BLOCKS.flatMap((block) => block.python ?? []).filter((name) => !name.includes(".")),
  );
}

/** Definitions of Blockly blocks whose `init` recolourBuiltin has wrapped. */
const recoloured = new WeakSet<object>();

/**
 * A Blockly block in a category with its own colour (not a "%{BKY_...}" reference) takes the
 * category's colour: Blockly's definition sets its own hue, so `init` is wrapped.
 * @param Blockly
 * @param type
 * @param colour The category's colour.
 */
function recolourBuiltin(Blockly: typeof BlocklyModule, type: string, colour: string | undefined): void {
  const definition = Blockly.Blocks[type] as { init?: (this: BlocklyModule.Block) => void } | undefined;
  const original = definition?.init;
  if (!definition || !original || !colour || colour.startsWith("%{") || recoloured.has(definition)) {
    return;
  }
  definition.init = function init(this: BlocklyModule.Block) {
    original.call(this);
    this.setColour(colour);
  };
  recoloured.add(definition);
}

/** Definitions of Blockly blocks whose `init` tuneBuiltin has wrapped. */
const tunedInits = new WeakSet<object>();

/**
 * Runs `afterInit` on each new block of a Blockly type, after Blockly's own `init`.
 * @param Blockly
 * @param type
 * @param afterInit
 */
function tuneBuiltin(
  Blockly: typeof BlocklyModule,
  type: string,
  afterInit: (block: BlocklyModule.Block) => void,
): void {
  const definition = Blockly.Blocks[type] as { init?: (this: BlocklyModule.Block) => void } | undefined;
  const original = definition?.init;
  if (!definition || !original || tunedInits.has(definition)) {
    return;
  }
  definition.init = function init(this: BlocklyModule.Block) {
    original.call(this);
    afterInit(this);
  };
  tunedInits.add(definition);
}

/**
 * A statement block that calls `mc`: after it the scheduler lets the other scripts run, so two
 * scripts build together, a command each in turn (program.js).
 * @param block
 * @param definition Its Blockly definition.
 */
function isCommand(block: Readonly<BlockDescriptor>, definition: BlocklyJson | undefined): boolean {
  return Boolean(definition && "previousStatement" in definition && block.python?.length);
}

/**
 * The program of the workspace, with the block of each line.
 * @param workspace
 * @param generator The `pythonGenerator` installBlocks has tuned.
 */
export function workspaceToProgram(workspace: BlocklyModule.Workspace, generator: PythonGenerator): Program {
  return generateProgram(workspace, generator, ENTRY_TYPES, TOP_LEVEL_TYPES, REPEATING_TYPES);
}

/**
 * The program of the workspace, as Python.
 * @param workspace
 * @param generator The `pythonGenerator` installBlocks has tuned.
 */
export function workspaceToPython(workspace: BlocklyModule.Workspace, generator: PythonGenerator): string {
  return workspaceToProgram(workspace, generator).code;
}
