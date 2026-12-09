// @vitest-environment jsdom
import "../../blockly-dom.ts";
import { act, configure, fireEvent, getConfig, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Session } from "../../../src/core/auth.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { RequireSession } from "../../../src/features/auth/session.tsx";
import { BlocksPage } from "../../../src/features/blocks/BlocksPage.tsx";
import { Blockly } from "../../core/constructor/harness.ts";
import { fakeApi } from "../../components/fake-projects.ts";
import { renderRoutes, testSession } from "../../render.tsx";
import { fakeRunner } from "../shell/fake-runner.ts";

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
        children: [{ path: "/blocks", element: <BlocksPage runner={runner} createApi={() => api.api} /> }],
      },
      { path: "/login", element: <p>login</p> },
    ],
    {
      path: "/blocks",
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

describe("BlocksPage", { timeout: 20_000 }, () => {
  // A cold start loads the lazy page and injects Blockly: longer than the default 1 s of findBy.
  const defaultWait = getConfig().asyncUtilTimeout;
  beforeAll(() => configure({ asyncUtilTimeout: 5_000 }));
  afterAll(() => configure({ asyncUtilTimeout: defaultWait }));

  it("the page opens the blocks with the toolbox in Russian", async () => {
    setup();
    expect(await screen.findByText("События")).toBeTruthy();
    expect(blockTexts().some((text) => text.includes("когда нажали «Старт»"))).toBe(true);
    expect(document.title).toBe("McConstructor — Atlantic School");
    expect(screen.getByLabelText("Загрузка Python…")).toBeTruthy();
  });

  it("Start sends the program of the blocks as main.py", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    await screen.findByRole("button", { name: /Чат/ });
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    expect(runner.runs.length).toBe(1);
    expect(Object.keys(runner.runs[0]!.files)).toEqual(["main.py"]);
    expect(runner.runs[0]!.files["main.py"]).toContain('message("hi")');
  });

  it("switching the language keeps the program and the project", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    expect(await screen.findByRole("button", { name: /Чат/ })).toBeTruthy();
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
    expect(await screen.findByRole("button", { name: /Чат/ })).toBeTruthy();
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
    await screen.findByRole("button", { name: /Чат/ });
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });
    expect(runner.runs.length).toBe(1);
    expect(runner.runs[0]!.files["main.py"]).toContain('message("hi")');
  });

  it("without a session the page goes to the login page with next", async () => {
    const { router } = setup({ session: null });
    expect(await screen.findByText("login")).toBeTruthy();
    expect(router.state.location.search).toBe("?next=%2Fblocks");
  });

  it("leaving the page removes the workspace and ends the runner", async () => {
    const { runner, unmount } = setup();
    await screen.findByText("События");
    const before = runner.disposed;
    unmount();
    expect(runner.disposed).toBe(before + 1);
    expect(document.querySelector(".injectionDiv")).toBeNull();
  });

  it("an error of a run marks its block with the explanation", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Чат", data: messageProject("hi") }],
      remembered: 1,
    });
    await screen.findByRole("button", { name: /Чат/ });
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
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
    await screen.findByRole("button", { name: /Чат/ });
    act(() => runner.ready());
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    await screen.findByText("Eventos");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Executar" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Executar" }));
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
});
