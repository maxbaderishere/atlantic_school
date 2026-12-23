// @vitest-environment jsdom
import "../../blockly-dom.ts";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Session } from "../../../src/core/auth.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { RequireSession } from "../../../src/features/auth/session.tsx";
import { BlocksPage } from "../../../src/features/blocks/BlocksPage.tsx";
import { Blockly } from "../../core/constructor/harness.ts";
import { fakeApi } from "../../components/fake-projects.ts";
import { renderRoutes, testSession } from "../../render.tsx";
import { fakePlotApi, fakeRunner, runStarted } from "../ide/fake-runner.ts";

/** Where project-session remembers the open project of McConstructor. */
const REMEMBERED_KEY = "mcide:project:mcconstructor:user-1";

/** A McConstructor project: "when run" with "write in chat" under it. */
function messageProject(text: string): object {
  return {
    format: "mcconstructor",
    version: 1,
    workspace: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: "mc_when_run",
            x: 40,
            y: 40,
            next: {
              block: {
                type: "mc_message",
                inputs: { TEXT: { shadow: { type: "text", fields: { TEXT: text } } } },
              },
            },
          },
        ],
      },
    },
  };
}

/** The text of every block of the page's workspace (Block.toString: fields and inputs, not the next block). */
function blockTexts(): string[] {
  return Blockly.common
    .getMainWorkspace()
    .getAllBlocks(false)
    .map((block) => block.toString());
}

/** The error on the first block of the type, or null. */
function warningOf(type: string): string | null {
  const block = Blockly.common
    .getMainWorkspace()
    .getAllBlocks(false)
    .find((candidate) => candidate.type === type);
  const icon = block?.getIcon(Blockly.icons.IconType.WARNING);
  return icon ? icon.getText() : null;
}

interface SetupOptions {
  /** The start address, "/blocks" by default. */
  path?: string;
  locale?: Locale;
  session?: Session | null;
  projects?: { id: number; name: string; data: object }[];
  /** The project of the last visit. */
  remembered?: number;
}

function setup(options: SetupOptions = {}) {
  const runner = fakeRunner();
  const api = fakeApi();
  for (const { id, name, data } of options.projects ?? []) {
    api.projects.set(id, { id, name, data: data as never, revision: 1 });
  }
  const view = renderRoutes(
    [
      {
        element: <RequireSession />,
        children: [
          {
            path: "/blocks",
            element: <BlocksPage runner={runner} createApi={() => api.api} createPlotApi={fakePlotApi} />,
          },
        ],
      },
      { path: "/login", element: <p>login</p> },
    ],
    {
      path: options.path ?? "/blocks",
      session: options.session === undefined ? testSession() : options.session,
      locale: options.locale ?? "ru",
    },
  );
  if (options.remembered !== undefined) {
    // renderRoutes clears localStorage; the shell reads it only after the session check resolves.
    localStorage.setItem(REMEMBERED_KEY, String(options.remembered));
  }
  return { runner, api, ...view };
}

/**
 * Waits for the first sign of the loaded page. A cold start loads the lazy chunk and injects Blockly,
 * which under a full test run takes longer than the default wait; the test timeout stays above this.
 */
function pageLoaded(name: string | RegExp, role?: "button"): Promise<HTMLElement> {
  const wait = { timeout: 15_000 };
  return role ? screen.findByRole(role, { name }, wait) : screen.findByText(name, {}, wait);
}

describe("BlocksPage", { timeout: 20_000 }, () => {
  it("labels McConstructor and opens saved programs directly from its toolbar", async () => {
    const { runner } = setup();
    await pageLoaded("События");
    act(() => runner.ready());
    expect(screen.getByRole("button", { name: "McConstructor" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Отменить" })).toBeVisible();
    const toolbar = within(screen.getByRole("toolbar", { name: "Программа и проект" }));
    fireEvent.click(toolbar.getByRole("button", { name: "Мои проекты" }));
    expect(await screen.findByText("Пока нет сохранённых проектов.")).toBeVisible();
  });

  it("the page opens the blocks with the toolbox in Russian", async () => {
    setup();
    expect(await pageLoaded("События")).toBeTruthy();
    expect(blockTexts().some((text) => text.includes("когда нажали «Старт»"))).toBe(true);
    expect(document.title).toBe("McConstructor — Atlantic School");
    // Python has not started in the test: the IDE waits under the loading card
    expect(screen.getByRole("status", { name: "Загрузка" })).toBeTruthy();
  });

  it.fails("the compact toolbox icons have a name and a tooltip in the student's language", async () => {
    const { runner } = setup();
    await pageLoaded("События");
    act(() => runner.ready());
    expect(screen.getByRole("treeitem", { name: "События" })).toHaveAttribute("title", "События");
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    expect(await screen.findByRole("treeitem", { name: "Eventos" })).toHaveAttribute("title", "Eventos");
  });

  it("Start sends the program of the blocks as main.py", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    await pageLoaded(/Чат/, "button");
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    await runStarted(runner);
    expect(runner.runs.length).toBe(1);
    expect(Object.keys(runner.runs[0]!.files)).toEqual(["main.py"]);
    expect(runner.runs[0]!.files["main.py"]).toContain('message("hi")');
  });

  it("switching the language keeps the program and the project", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    expect(await pageLoaded(/Чат/, "button")).toBeTruthy();
    expect(await screen.findByText("Сохранено")).toBeTruthy();
    const disposed = runner.disposed;
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    expect(await screen.findByText("Eventos")).toBeTruthy();
    expect(blockTexts().some((text) => text.includes("escrever no chat"))).toBe(true);
    expect(screen.getByRole("button", { name: /Чат/ })).toBeTruthy();
    expect(await screen.findByText("Salvo")).toBeTruthy();
    expect(runner.disposed).toBe(disposed);
  });

  it("the project of the last visit opens with the page", async () => {
    const { api } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("привет") }],
      remembered: 1,
    });
    expect(await pageLoaded(/Чат/, "button")).toBeTruthy();
    await waitFor(() =>
      expect(blockTexts().some((text) => text.includes("написать в чат") && text.includes("привет"))).toBe(
        true,
      ),
    );
    expect(api.calls).toContainEqual(["get", 1]);
  });

  it("Ctrl+Enter runs the program of the blocks", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    await pageLoaded(/Чат/, "button");
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });
    await runStarted(runner);
    expect(runner.runs.length).toBe(1);
    expect(runner.runs[0]!.files["main.py"]).toContain('message("hi")');
  });

  it("without a session the page goes to the login page with next", async () => {
    const { router } = setup({ session: null });
    expect(await pageLoaded("login")).toBeTruthy();
    expect(router.state.location.search).toBe("?next=%2Fblocks");
  });

  it("leaving the page removes the workspace and ends the runner", async () => {
    const { runner, unmount } = setup();
    await pageLoaded("События");
    const before = runner.disposed;
    const workspaceId = Blockly.common.getMainWorkspace().id;
    unmount();
    expect(runner.disposed).toBe(before + 1);
    expect(document.querySelector(".injectionDiv")).toBeNull();
    expect(Blockly.Workspace.getById(workspaceId)).toBeNull();
  });

  it("a lesson in the address opens next to the blocks", async () => {
    setup({ path: "/blocks?lesson=first-blocks" });
    const panel = await screen.findByRole("complementary", { name: "Урок" }, { timeout: 15_000 });
    expect(within(panel).getByText("Первые блоки")).toBeTruthy();
    expect(await screen.findByRole("button", { name: /Первые блоки/ })).toBeTruthy();
    expect(
      Blockly.common
        .getMainWorkspace()
        .getAllBlocks(false)
        .some((block) => block.type === "mc_when_run"),
    ).toBe(true);
  });

  it("hiding a lesson and opening the console keeps the live block workspace", async () => {
    const { runner } = setup({ path: "/blocks?lesson=first-blocks" });
    await pageLoaded("События");
    const workspace = Blockly.common.getMainWorkspace();
    const panel = await screen.findByRole("complementary", { name: "Урок" });
    fireEvent.click(within(panel).getByRole("button", { name: "Свернуть урок" }));
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
    expect(screen.queryByRole("log")).toBeNull();
    act(() => runner.handlers.onStdout!("42"));
    fireEvent.click(screen.getByRole("button", { name: "Консоль", expanded: false }));
    await within(screen.getByRole("log")).findByText("42");
    fireEvent.click(screen.getByRole("button", { name: "Консоль", expanded: true }));
    expect(screen.queryByRole("log")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Развернуть урок" }));
    expect(await screen.findByRole("complementary", { name: "Урок" })).toBeVisible();
    expect(Blockly.common.getMainWorkspace()).toBe(workspace);
  });

  it("an error of a run marks its block with the explanation", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    await pageLoaded(/Чат/, "button");
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    await runStarted(runner);
    const code = runner.runs[0]!.files["main.py"]!;
    const line = code.split("\n").findIndex((text) => text.includes("message(")) + 1;
    act(() =>
      runner.handlers.onError!("Traceback…", {
        type: "WrongTypeError",
        message: "bad",
        code: "not_a_number",
        field: "text",
        name: null,
        line,
      }),
    );
    await waitFor(() => expect(warningOf("mc_message")).not.toBeNull());
    expect(warningOf("mc_message")!.replace(/\s+/g, " ")).toBe(
      "Ошибка Здесь (текст или число) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.",
    );
    expect(warningOf("mc_when_run")).toBeNull();
  });

  it("after a language switch an error is explained in the new language", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    await pageLoaded(/Чат/, "button");
    act(() => runner.ready());
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    await screen.findByText("Eventos");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Executar" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Executar" }));
    await runStarted(runner);
    const code = runner.runs[0]!.files["main.py"]!;
    const line = code.split("\n").findIndex((text) => text.includes("message(")) + 1;
    act(() =>
      runner.handlers.onError!("Traceback…", {
        type: "WrongTypeError",
        message: "bad",
        code: "not_a_number",
        field: "text",
        name: null,
        line,
      }),
    );
    await waitFor(() => expect(warningOf("mc_message")).not.toBeNull());
    expect(warningOf("mc_message")!.replace(/\s+/g, " ")).toBe(
      "Erro Aqui (texto ou número) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto.",
    );
  });

  it("the save status is on the left; the lesson and the project keep the right corner", async () => {
    setup();
    const status = await screen.findByText("Не сохранено");
    const after = (element: Element, other: Element): boolean =>
      Boolean(element.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(after(screen.getByRole("button", { name: "Очистить плот" }), status)).toBe(true);
    expect(after(status, screen.getByRole("button", { name: "Урок" }))).toBe(true);
  });
});
