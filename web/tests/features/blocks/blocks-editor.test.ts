// @vitest-environment jsdom
import "../../blockly-dom.ts";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { shadowText } from "../../../src/core/constructor/define.ts";
import { readProject } from "../../../src/core/constructor/project.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { createBlocksEditor } from "../../../src/features/blocks/blocks-editor.ts";
import type { BlocksEditor } from "../../../src/features/blocks/blocks-editor.ts";
import { Blockly, underWhenRun } from "../../core/constructor/harness.ts";

function messageProject(text: string): object {
  return {
    format: "mcconstructor",
    version: 1,
    workspace: underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText(text) } }]),
  };
}

describe("createBlocksEditor", { timeout: 20_000 }, () => {
  let editor: BlocksEditor | null = null;
  let container: HTMLElement | null = null;

  function makeContainer(): HTMLElement {
    container = document.createElement("main");
    document.body.appendChild(container);
    return container;
  }

  async function opened(
    locale: "ru" | "pt-br" = "ru",
  ): Promise<{ editor: BlocksEditor; container: HTMLElement; onRun: ReturnType<typeof vi.fn> }> {
    const element = makeContainer();
    editor = createBlocksEditor({ locale, loadFont: async () => {} });
    editor.setContainer(element);
    const onRun = vi.fn();
    await editor.load({ onRun });
    return { editor, container: element, onRun };
  }

  afterEach(() => {
    editor?.dispose();
    editor = null;
    container?.remove();
    container = null;
  });

  const blockTexts = (e: BlocksEditor): string[] =>
    e
      .getWorkspace()!
      .getAllBlocks(false)
      .map((b) => b.toString());

  const warningOf = (e: BlocksEditor, type: string): string | null => {
    const block = e
      .getWorkspace()!
      .getAllBlocks(false)
      .find((b) => b.type === type);
    const icon = block?.getIcon(Blockly.icons.IconType.WARNING);
    return icon ? icon.getText() : null;
  };

  function failure(line: number): ErrorDetails {
    return { type: "WrongTypeError", message: "bad", code: "not_a_number", field: "text", name: null, line };
  }

  function lineOfMessage(e: BlocksEditor): number {
    const code = e.getFiles()["main.py"]!;
    return code.split("\n").findIndex((l) => l.includes("message(")) + 1;
  }

  const EXPLAINED = {
    message:
      "Здесь (текст или число) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.",
    technical: "WrongTypeError: bad",
  };

  it("load opens a new program and the toolbox in the page's language", async () => {
    const o = await opened();
    expect(within(o.container).getByText("События")).toBeTruthy();
    expect(blockTexts(o.editor).some((t) => t.includes("когда нажали «Старт»"))).toBe(true);
  });

  it("getFiles gives main.py with the Python of the blocks", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    const files = e.getFiles();
    expect(Object.keys(files)).toEqual(["main.py"]);
    expect(files["main.py"]).toContain('message("hi")');
    expect(files["main.py"]).toContain("run_scripts([");
  });

  it("explainError marks the block of the line and explains in the page's language", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    const line = lineOfMessage(e);
    expect(line).toBeGreaterThan(0);
    expect(e.explainError!("Traceback", failure(line))).toEqual(EXPLAINED);
    expect(warningOf(e, "mc_message")!.startsWith("Ошибка\n")).toBe(true);
  });

  it("an error of a line without a block is shown on «when run»", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    e.getFiles();
    expect(e.explainError!("Traceback", failure(1))?.technical).toBe("WrongTypeError: bad");
    expect(warningOf(e, "mc_when_run")).not.toBeNull();
  });

  it("explainError gives null without details or before a run", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    expect(e.explainError!("x", null)).toBeNull();
    expect(e.explainError!("Traceback", failure(3))).toBeNull();
  });

  it("a new run clears the mark", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    e.explainError!("Traceback", failure(lineOfMessage(e)));
    expect(warningOf(e, "mc_message")).not.toBeNull();
    e.onRunStart!();
    expect(warningOf(e, "mc_message")).toBeNull();
  });

  it("the project: open, save and reset", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    expect(readProject(e.project.save()).format).toBe("mcconstructor");
    e.project.reset();
    expect(blockTexts(e)).toHaveLength(1);
    e.project.open(messageProject("hi"));
    const before = blockTexts(e);
    expect(() => e.project.open({ format: "python" })).toThrow();
    expect(blockTexts(e)).toEqual(before);
  });

  it("onChange calls the listener for a change and stops after the returned function", async () => {
    const { editor: e } = await opened();
    const listener = vi.fn();
    const off = e.project.onChange(listener);
    Blockly.serialization.blocks.append({ type: "mc_message" }, e.getWorkspace()!);
    await waitFor(() => expect(listener).toHaveBeenCalled());
    off();
    listener.mockClear();
    Blockly.serialization.blocks.append({ type: "mc_message" }, e.getWorkspace()!);
    await new Promise((r) => setTimeout(r, 20));
    expect(listener).not.toHaveBeenCalled();
  });

  it("Ctrl+Enter and Cmd+Enter run the program until dispose", async () => {
    const { editor: e, onRun } = await opened();
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });
    fireEvent.keyDown(document, { key: "Enter", metaKey: true });
    expect(onRun).toHaveBeenCalledTimes(2);
    e.dispose();
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });
    expect(onRun).toHaveBeenCalledTimes(2);
  });

  it("dispose removes the workspace", async () => {
    const { editor: e, container: c } = await opened();
    expect(c.querySelector(".injectionDiv")).not.toBeNull();
    e.dispose();
    expect(c.querySelector(".injectionDiv")).toBeNull();
    expect(e.getWorkspace()).toBeNull();
  });

  it("setLocale switches the toolbox and the blocks and keeps the program", async () => {
    const { editor: e, container: c } = await opened();
    e.project.open(messageProject("hi"));
    const files = e.getFiles();
    e.setLocale("pt-br");
    expect(within(c).getByText("Eventos")).toBeTruthy();
    expect(blockTexts(e).some((t) => t.includes("escrever no chat"))).toBe(true);
    expect(e.getFiles()).toEqual(files);
  });

  it("the project stays the same after setLocale", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    const before = JSON.stringify(e.project.save());
    e.setLocale("pt-br");
    expect(JSON.stringify(e.project.save())).toBe(before);
  });

  it("setLocale before load opens the editor in the new language", async () => {
    const element = makeContainer();
    editor = createBlocksEditor({ locale: "ru", loadFont: async () => {} });
    editor.setContainer(element);
    editor.setLocale("pt-br");
    await editor.load({ onRun: vi.fn() });
    expect(within(element).getByText("Eventos")).toBeTruthy();
  });

  it("after setLocale the mark is gone and errors are explained in the new language", async () => {
    const { editor: e } = await opened();
    e.project.open(messageProject("hi"));
    const line = lineOfMessage(e);
    e.explainError!("Traceback", failure(line));
    expect(warningOf(e, "mc_message")).not.toBeNull();
    e.setLocale("pt-br");
    expect(warningOf(e, "mc_message")).toBeNull();
    e.getFiles();
    expect(e.explainError!("Traceback", failure(line))?.message).toBe(
      "Aqui (texto ou número) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto.",
    );
    expect(warningOf(e, "mc_message")!.startsWith("Erro\n")).toBe(true);
  });

  it("setLocale does not warn", async () => {
    const { editor: e } = await opened();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    e.setLocale("pt-br");
    e.setLocale("ru");
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  // Fails until BF2: a new function has the comment "Опишите эту функцию…".
  it.fails("a new function has no comment of its own", async () => {
    const { editor: e } = await opened();
    const workspace = e.getWorkspace()!;
    const create = (): void => {
      for (const type of ["procedures_defnoreturn", "procedures_defreturn"]) {
        expect(workspace.newBlock(type).getCommentText()).toBeNull();
      }
    };
    create();
    e.setLocale("pt-br");
    create();
  });

  it("a project with a function keeps its program after a change of language and reopening", async () => {
    const { editor: e } = await opened();
    const project = {
      format: "mcconstructor",
      version: 1,
      workspace: {
        blocks: {
          languageVersion: 0,
          blocks: [
            {
              type: "mc_when_run",
              x: 0,
              y: 0,
              next: {
                block: {
                  type: "procedures_callnoreturn",
                  extraState: { name: "сказать", params: ["что"] },
                  inputs: { ARG0: shadowText("hi") },
                },
              },
            },
            {
              type: "procedures_defnoreturn",
              x: 0,
              y: 200,
              fields: { NAME: "сказать" },
              extraState: { params: [{ name: "что" }] },
              inputs: {
                STACK: {
                  block: {
                    type: "mc_message",
                    inputs: {
                      TEXT: { block: { type: "variables_get", fields: { VAR: { name: "что" } } } },
                    },
                  },
                },
              },
            },
          ],
        },
      },
    };
    const definitions = (): number =>
      e
        .getWorkspace()!
        .getAllBlocks(false)
        .filter((b) => b.type === "procedures_defnoreturn").length;
    e.project.open(project);
    const before = e.getFiles()["main.py"];
    expect(before).toContain("def сказать(что):");
    expect(definitions()).toBe(1);

    e.setLocale("pt-br");
    expect(e.getFiles()["main.py"]).toBe(before);
    expect(definitions()).toBe(1);

    const saved = e.project.save();
    e.project.reset();
    e.project.open(saved);
    expect(e.getFiles()["main.py"]).toBe(before);
    expect(definitions()).toBe(1);
  });

  it("a dispose while the font loads leaves one workspace", async () => {
    const element = makeContainer();
    let release: () => void = () => {};
    const font = new Promise<void>((resolve) => {
      release = resolve;
    });
    editor = createBlocksEditor({ locale: "ru", loadFont: () => font });
    editor.setContainer(element);
    const first = editor.load({ onRun: vi.fn() });
    editor.dispose();
    const second = editor.load({ onRun: vi.fn() });
    release();
    await Promise.all([first, second]);
    expect(element.querySelectorAll(".injectionDiv")).toHaveLength(1);
  });
});
