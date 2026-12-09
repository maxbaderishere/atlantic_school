// @vitest-environment jsdom
import { StubResizeObserver } from "../../blockly-dom.ts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BLOCKS } from "../../../src/core/constructor/registry.ts";
import { shadowText } from "../../../src/core/constructor/define.ts";
import type { BlocklyJson } from "../../../src/core/constructor/define.ts";
import { buildToolbox } from "../../../src/core/constructor/toolbox.ts";
import {
  CATEGORY_COLOUR_PROPERTY,
  FLYOUT_MARGIN,
  createWorkspace,
  loadBlockFont,
} from "../../../src/core/constructor/workspace.ts";
import type { OpenWorkspace } from "../../../src/core/constructor/workspace.ts";
import { Blockly, underWhenRun } from "./harness.ts";

describe("createWorkspace", { timeout: 20_000 }, () => {
  let container: HTMLElement | null = null;
  let opened: OpenWorkspace | null = null;

  function open(state?: BlocklyJson): OpenWorkspace {
    container = document.createElement("main");
    document.body.appendChild(container);
    opened = createWorkspace(Blockly, container, {
      toolbox: buildToolbox(BLOCKS, "ru"),
      media: "/next/blockly-media/",
      ...(state ? { state } : {}),
    });
    return opened;
  }

  afterEach(() => {
    opened?.dispose();
    opened = null;
    container?.remove();
    container = null;
    vi.restoreAllMocks();
  });

  it("opens a new program in the school's theme with the mc renderer", () => {
    const { workspace } = open();
    expect(workspace.getTopBlocks(false).map((b) => b.type)).toEqual(["mc_when_run"]);
    expect(workspace.getTheme().name).toBe("school");
    expect(workspace.options.renderer).toBe("mc");
  });

  it("opens the given program; one it cannot load gives a new program", () => {
    const given = open(underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText("hi") } }]));
    expect(
      given.workspace
        .getAllBlocks(false)
        .map((b) => b.type)
        .filter((t) => t === "mc_when_run" || t === "mc_message")
        .sort(),
    ).toEqual(["mc_message", "mc_when_run"]);
    given.dispose();
    opened = null;
    container?.remove();

    const broken = open({ blocks: { languageVersion: 0, blocks: [{ type: "no_such_block" }] } });
    expect(broken.workspace.getAllBlocks(false).map((b) => b.type)).toEqual(["mc_when_run"]);
  });

  it("the theme takes its colours from the page's tokens", () => {
    const theme = open().workspace.getTheme();
    for (const name of [
      "workspaceBackgroundColour",
      "toolboxBackgroundColour",
      "flyoutBackgroundColour",
      "scrollbarColour",
    ]) {
      expect(theme.getComponentStyle(name)).toMatch(/^var\(--color-/);
    }
  });

  it("a block becomes an insertion marker in the theme's colour", () => {
    // a colour Blockly cannot parse used to throw here and leave a phantom block mid-drag
    const { workspace } = open();
    const block = workspace.newBlock("mc_message");
    block.initSvg();
    expect(() => block.setInsertionMarker(true)).not.toThrow();
    expect(block.isInsertionMarker()).toBe(true);
  });

  it("a toolbox category shows its colour as a dot, not as a stripe on the row's edge", () => {
    open();
    const rows = [...document.querySelectorAll<HTMLElement>(".blocklyToolboxCategory")];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.style.getPropertyValue(CATEGORY_COLOUR_PROPERTY)).not.toBe("");
      expect(row.style.borderLeft).toBe("");
    }
  });

  it("the flyout is opaque, so blocks under it do not show through", () => {
    expect(open().workspace.getTheme().getComponentStyle("flyoutOpacity")).toBe("1");
  });

  it("the toolbox keeps its scale when the workspace zooms", () => {
    const { workspace } = open();
    workspace.setScale(2);
    const flyout = workspace.getToolbox()!.getFlyout() as Blockly.VerticalFlyout;
    expect(flyout.getFlyoutScale()).toBe(0.9);
    expect(flyout.MARGIN).toBe(FLYOUT_MARGIN);
  });

  it("keeps svg hidden by Blockly's display attribute hidden under a page-wide svg rule", () => {
    open();
    const css = [...document.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    expect(css).toContain('.injectionDiv svg[display="none"] { display: none; }');
  });

  it("dispose stops following the container and removes the workspace", () => {
    const disconnect = vi.spyOn(StubResizeObserver.prototype, "disconnect");
    const opened2 = open();
    opened2.dispose();
    opened = null;
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(container!.querySelector(".injectionDiv")).toBeNull();
  });

  it("loadBlockFont asks for the block font and never fails", async () => {
    const load = vi.spyOn(document.fonts, "load");
    await loadBlockFont();
    expect(load).toHaveBeenCalledWith('600 12pt "Inter Variable", system-ui, sans-serif', "Aa Аа Çç");
    load.mockRejectedValue(new Error("no font"));
    await expect(loadBlockFont()).resolves.toBeUndefined();
  });
});
