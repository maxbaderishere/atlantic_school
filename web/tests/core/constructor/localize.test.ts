// @vitest-environment node
// Blocks switch language without a reload: texts change, generators stay tuned once.

import assert from "node:assert/strict";
import { Order } from "blockly/python";
import * as ptMessages from "blockly/msg/pt-br";
import * as ruMessages from "blockly/msg/ru";
import { afterEach, test } from "vitest";

import { shadowText } from "../../../src/core/constructor/define.ts";
import { DEFAULT_VARIABLE } from "../../../src/core/constructor/blocks/entities/spawn-entity.ts";
import {
  BLOCKS,
  BLOCK_BY_TYPE,
  installBlocks,
  localizeBlocks,
} from "../../../src/core/constructor/registry.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import {
  Blockly,
  exampleState,
  failOnBlocklyWarnings,
  openWorkspace,
  pythonGenerator,
  scriptBodies,
  toPython,
  underWhenRun,
} from "./harness.ts";

type Messages = { default?: Record<string, string> };
const MESSAGES: Record<Locale, Record<string, string>> = {
  ru: (ruMessages as unknown as Messages).default ?? (ruMessages as unknown as Record<string, string>),
  "pt-br": (ptMessages as unknown as Messages).default ?? (ptMessages as unknown as Record<string, string>),
};

function useLocale(locale: Locale): void {
  Blockly.setLocale(MESSAGES[locale]);
  localizeBlocks({ Blockly, generator: pythonGenerator, Order }, locale);
}

afterEach(() => {
  useLocale("ru");
});

const hi = (): ReturnType<typeof underWhenRun> =>
  underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText("hi") } }]);

test("the blocks take the texts and tooltips of the language they are localized to", () => {
  useLocale("pt-br");
  const pt = openWorkspace(hi());
  try {
    const blocks = pt.workspace.getAllBlocks(true);
    const hat = blocks.find((b) => b.type === "mc_when_run")!;
    const message = blocks.find((b) => b.type === "mc_message")!;
    assert.ok(hat.toString().includes("quando clicar em «Executar»"));
    assert.ok(message.toString().includes("escrever no chat"));
    assert.equal(message.getTooltip(), BLOCK_BY_TYPE.get("mc_message")!.docs["pt-br"].description);
  } finally {
    pt.dispose();
  }
  useLocale("ru");
  const ru = openWorkspace(hi());
  try {
    const hat = ru.workspace.getAllBlocks(true).find((b) => b.type === "mc_when_run")!;
    assert.ok(hat.toString().includes("когда нажали «Старт»"));
  } finally {
    ru.dispose();
  }
});

test("localizing again does not warn", () => {
  failOnBlocklyWarnings(() => {
    useLocale("pt-br");
  });
  failOnBlocklyWarnings(() => {
    useLocale("ru");
  });
});

test("every example gives the same Python in both languages", () => {
  // The variable a block creates is named in the language of the page: compare with a neutral name.
  const neutral = (code: string): string =>
    Object.values(DEFAULT_VARIABLE).reduce(
      (text, name) => text.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${name}(?![\\p{L}\\p{N}_])`, "gu"), "v"),
      code,
    );
  const all = BLOCKS.flatMap((b) => b.examples.map(exampleState));
  const ru = all.map((state) => neutral(toPython(state)));
  useLocale("pt-br");
  const pt = all.map((state) => neutral(toPython(state)));
  assert.deepEqual(pt, ru);
});

test("every When run block has its cap, also after localizing", () => {
  const twoHats = {
    blocks: {
      languageVersion: 0,
      blocks: [
        { type: "mc_when_run", x: 0, y: 0 },
        { type: "mc_when_run", x: 0, y: 300 },
      ],
    },
  };
  const check = (locale: Locale): void => {
    Blockly.setLocale(MESSAGES[locale]);
    localizeBlocks({ Blockly, generator: pythonGenerator, Order }, locale);
    const opened = openWorkspace(twoHats);
    try {
      const hats = opened.workspace.getAllBlocks(true).filter((b) => b.type === "mc_when_run");
      assert.equal(hats.length, 2);
      for (const hat of hats) {
        assert.equal((hat as unknown as { hat?: string }).hat, "cap");
      }
    } finally {
      opened.dispose();
    }
  };
  check("ru");
  check("pt-br");
});

test("installing again keeps one step after a command", () => {
  installBlocks({ Blockly, generator: pythonGenerator, Order }, "ru");
  assert.equal(scriptBodies(toPython(hi())), 'message("hi")\nyield\n');
});
