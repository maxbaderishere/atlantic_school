// @vitest-environment jsdom
import "../../blockly-dom.ts";
import { afterEach, describe, expect, it } from "vitest";

import { BLOCKS } from "../../../src/core/constructor/registry.ts";
import { shadowText } from "../../../src/core/constructor/define.ts";
import type { BlocklyJson } from "../../../src/core/constructor/define.ts";
import { createErrorMarker } from "../../../src/core/constructor/error-marker.ts";
import { buildToolbox } from "../../../src/core/constructor/toolbox.ts";
import { createWorkspace } from "../../../src/core/constructor/workspace.ts";
import type { OpenWorkspace } from "../../../src/core/constructor/workspace.ts";
import { Blockly, underWhenRun } from "./harness.ts";

describe("createErrorMarker", { timeout: 20_000 }, () => {
  let container: HTMLElement | null = null;
  let opened: OpenWorkspace | null = null;

  function open(state: BlocklyJson): OpenWorkspace {
    container = document.createElement("main");
    document.body.appendChild(container);
    opened = createWorkspace(Blockly, container, {
      toolbox: buildToolbox(BLOCKS, "ru"),
      media: "/next/blockly-media/",
      state,
    });
    return opened;
  }

  const messageProgram = (): BlocklyJson =>
    underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText("hi") } }]);

  function find(ws: Blockly.WorkspaceSvg, type: string): Blockly.BlockSvg {
    const block = ws.getAllBlocks(false).find((b) => b.type === type);
    if (!block) throw new Error(`no ${type} block`);
    return block;
  }

  function iconText(block: Blockly.BlockSvg): string | null {
    return block.getIcon(Blockly.icons.IconType.WARNING)?.getText() ?? null;
  }

  afterEach(() => {
    opened?.dispose();
    opened = null;
    container?.remove();
    container = null;
  });

  it("show puts the error on the block under a title and selects it", () => {
    const { workspace } = open(messageProgram());
    const message = find(workspace, "mc_message");
    createErrorMarker(Blockly, workspace, "Ошибка").show(message.id, null, "Нет такого блока");
    expect(iconText(message)).toBe("Ошибка\nНет такого блока");
    // jsdom has no focus, which Blockly 13 selects by: the block's class is what shows here
    expect(message.getSvgRoot().classList.contains("blocklySelected")).toBe(true);
    expect(find(workspace, "mc_when_run").getSvgRoot().classList.contains("blocklySelected")).toBe(false);
  });

  it("a long explanation is wrapped", () => {
    const { workspace } = open(messageProgram());
    const message = find(workspace, "mc_message");
    const text = Array(20).fill("слово").join(" ");
    createErrorMarker(Blockly, workspace, "Ошибка").show(message.id, null, text);
    const lines = (iconText(message) ?? "").split("\n").slice(1);
    // Blockly balances the lines around the limit instead of cutting at it: 20 words make two lines of 59
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.length).toBeLessThanOrEqual(3);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(64);
    expect(lines.join(" ")).toBe(text);
  });

  it("an error about an input marks the student's block plugged into it", () => {
    const state = {
      ...underWhenRun([
        {
          type: "mc_message",
          inputs: { TEXT: { block: { type: "variables_get", fields: { VAR: { id: "v1" } } } } },
        },
      ]),
      variables: [{ name: "x", id: "v1" }],
    } as BlocklyJson;
    const { workspace } = open(state);
    const message = find(workspace, "mc_message");
    const variable = find(workspace, "variables_get");
    createErrorMarker(Blockly, workspace, "Ошибка").show(message.id, "TEXT", "Не то");
    expect(iconText(variable)).toBe("Ошибка\nНе то");
    expect(iconText(message)).toBeNull();
  });

  it("a shadow in the input keeps the error on the block itself", () => {
    const { workspace } = open(messageProgram());
    const message = find(workspace, "mc_message");
    createErrorMarker(Blockly, workspace, "Ошибка").show(message.id, "TEXT", "Не то");
    expect(iconText(message)).toBe("Ошибка\nНе то");
  });

  it("clear removes the error; a block deleted meanwhile is skipped", () => {
    const { workspace } = open(messageProgram());
    const message = find(workspace, "mc_message");
    const marker = createErrorMarker(Blockly, workspace, "Ошибка");
    marker.show(message.id, null, "x");
    marker.clear();
    expect(iconText(message)).toBeNull();
    expect(() => marker.show("no-such-id", null, "x")).not.toThrow();
    for (const block of workspace.getAllBlocks(false)) {
      expect(iconText(block)).toBeNull();
    }
  });
});
