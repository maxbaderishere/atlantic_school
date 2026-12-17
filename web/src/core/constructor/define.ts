// What a block module is made of. Each block of McConstructor lives in one module under blocks/
// and exports `defineBlock({...})`: its look, its Python, its texts, its docs and its examples.
// How to add one: docs/adding-a-block.md.
//
// Plain data, no Blockly import: block modules load the same in the browser and in Node tests.
// registry.js turns the descriptors into Blockly blocks and generators.

import type * as BlocklyModule from "blockly";
import { LOCALES, type Locale } from "../shared/locale.ts";
import { MATERIALS } from "../shared/materials.ts";
import { CATEGORIES } from "./categories.ts";
import type { Helpers } from "./generator-helpers.ts";

/** JSON in Blockly's serialization format (blocks, definitions, toolbox entries, workspaces). */
export type BlocklyJson = Record<string, unknown>;

export interface BlockDocs {
  /** One or two sentences for the student; also the block's tooltip. */
  description: string;
  /** Input or field name -> what it means. */
  args?: Record<string, string>;
}

/** One generation test: the blocks, and the Python they must give. */
export interface BlockExample {
  /** Blocks in Blockly's JSON serialization, stacked under "when run" in this order. */
  blocks?: BlocklyJson[];
  /** A whole workspace instead, when the example needs its own layout. */
  workspace?: BlocklyJson;
  /** The expected program. */
  python: string;
}

export interface BlockDescriptor {
  /** Blockly type: "mc_..." for our blocks, Blockly's name for a built-in one. */
  type: string;
  /** Category id from categories.js. */
  category: string;
  /** Place in the category's toolbox, smaller first. */
  order: number;
  /**
   * The block and its texts come with Blockly: no `definition`;
   * `messages` may only replace Blockly's own texts; `generator`, when given, replaces Blockly's.
   */
  builtin?: boolean;
  /**
   * A program starts at this block ("when run"): only blocks
   * attached under an entry block become code.
   */
  entry?: boolean | "repeat";
  /**
   * Lies apart at the top of the workspace and defines what the scripts use (a function): its code
   * goes before the scripts, wherever it lies.
   */
  topLevel?: boolean;
  /**
   * Only for a built-in block: changes each new block of this type after Blockly's own `init`
   * (hides what McConstructor does not offer).
   */
  afterInit?: (block: BlocklyModule.Block) => void;
  /**
   * Blockly JSON definition without `type`; `colour` and `tooltip` come from the category and
   * the docs. Texts are "%{BKY_KEY}" references to `messages`.
   */
  definition?: BlocklyJson | ((context: { locale: Locale }) => BlocklyJson);
  /**
   * Python of the block: a statement's code with its "\n", or [expression, order] for a value.
   */
  generator?: (block: BlocklyModule.Block, g: Helpers) => string | [string, number];
  /**
   * Names from the `mc` module the generator calls: variables of the
   * student never take them.
   */
  python?: string[];
  /**
   * Extra fields of the toolbox entry (shadow inputs, extraState); an array gives several entries.
   */
  toolbox?: BlocklyJson | BlocklyJson[] | ((locale: Locale) => BlocklyJson | BlocklyJson[]);
  /** Texts for "%{BKY_KEY}", per language. */
  messages?: Record<Locale, Record<string, string>>;
  /** For the tooltip and the documentation panel. */
  docs: Record<Locale, BlockDocs>;
  /** At least one; the tests generate each. */
  examples: BlockExample[];
}

/**
 * Declares a block; the argument is returned frozen, ready for blocks/index.js.
 * @throws {Error} The descriptor is wrong (see `checkDescriptor`).
 */
export function defineBlock(descriptor: BlockDescriptor): Readonly<BlockDescriptor> {
  checkDescriptor(descriptor);
  return Object.freeze(descriptor);
}

/**
 * Checks what the types do not guarantee, so a wrong block fails when it is declared.
 * @throws {Error} The first failed check, naming the block.
 */
function checkDescriptor(descriptor: BlockDescriptor): void {
  // The argument comes from block modules that may be wrong at run time: look at it as unknown.
  const d: Partial<Record<keyof BlockDescriptor, unknown>> = { ...descriptor };
  const type = d.type;
  if (typeof type !== "string" || type === "") {
    throw new Error("defineBlock: a block needs a type");
  }
  const name = `defineBlock("${type}")`;
  if (!CATEGORIES.some((c) => c.id === d.category)) {
    throw new Error(`${name}: unknown category "${String(d.category)}"; the categories are in categories.ts`);
  }
  const docs = d.docs as Partial<Record<Locale, Partial<BlockDocs>>> | undefined;
  for (const locale of LOCALES) {
    if (!docs?.[locale]?.description?.trim()) {
      throw new Error(`${name}: no docs.${locale}.description`);
    }
  }
  const examples = d.examples;
  if (!Array.isArray(examples) || examples.length === 0) {
    throw new Error(`${name}: no examples; a block needs at least one`);
  }
  (examples as Partial<BlockExample>[]).forEach((example, i) => {
    if (!example.blocks && !example.workspace) {
      throw new Error(`${name}: example ${i + 1} has neither blocks nor workspace`);
    }
  });
  if (!d.builtin && !d.definition) {
    throw new Error(`${name}: a block of ours needs a definition`);
  }
  if (!d.builtin && typeof d.generator !== "function") {
    throw new Error(`${name}: a block of ours needs a generator`);
  }
  if (d.afterInit !== undefined && !d.builtin) {
    throw new Error(
      `${name}: afterInit is only for a built-in block; a block of ours has its own definition`,
    );
  }
}

/**
 * A number the student can edit in place, for toolbox inputs and examples.
 */
export function shadowNumber(value: number): BlocklyJson {
  return { shadow: { type: "math_number", fields: { NUM: value } } };
}

/**
 * A text the student can edit in place.
 */
export function shadowText(value: string): BlocklyJson {
  return { shadow: { type: "text", fields: { TEXT: value } } };
}

/** A dropdown block for shadow inputs, and where its options come from. */
export interface DropdownShadow {
  /** Name of the shadow function, for the error: "shadowItem". */
  helper: string;
  /** Block type with the dropdown: "mc_item". */
  type: string;
  /** Name of the dropdown field: "ITEM". */
  field: string;
  /** Values of the dropdown, the same list its definition uses. */
  options: readonly string[];
  /** Where the options are listed, for the error: "shared/items.ts". */
  source: string;
}

/**
 * A dropdown block the student can change in place, set to `value`. Blockly would keep the
 * first option for a value the dropdown does not have, so such a value throws instead.
 * @throws {Error} `value` is not one of `dropdown.options`.
 */
export function shadowOption(dropdown: DropdownShadow, value: string): BlocklyJson {
  if (!dropdown.options.includes(value)) {
    throw new Error(
      `${dropdown.helper}(${JSON.stringify(value)}): not an option of the ${dropdown.type} dropdown; ` +
        `the options are the ids in ${dropdown.source}`,
    );
  }
  return { shadow: { type: dropdown.type, fields: { [dropdown.field]: value } } };
}

/**
 * A block type picked from the list of materials (blocks/world/material.js).
 * @throws {Error} `id` is not in shared/materials.js.
 */
export function shadowMaterial(id: string): BlocklyJson {
  return shadowOption(
    {
      helper: "shadowMaterial",
      type: "mc_material",
      field: "MATERIAL",
      options: MATERIALS.map((m) => m.id),
      source: "shared/materials.ts",
    },
    id,
  );
}

/**
 * A block plugged into an input, for examples: `{ X: plug({ type: "variables_get", ... }) }`.
 * @param block Block in Blockly's JSON serialization.
 */
export function plug(block: BlocklyJson): BlocklyJson {
  return { block };
}
