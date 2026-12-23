import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { RequireSession } from "../../../src/features/auth/session.tsx";
import { Ide } from "../../../src/features/ide/Ide.tsx";
import type { EditorPage } from "../../../src/features/ide/Ide.tsx";
import { renderRoutes, testSession } from "../../render.tsx";
import { fakeApi, fakeEditor } from "../../components/fake-projects.ts";
import { fakePlotApi, fakeRunner, runStarted } from "./fake-runner.ts";

/** Where project-session remembers the open project: `mcide:project:<language>:<user id>`. */
const REMEMBERED_KEY = "mcide:project:python:user-1";

interface SetupOptions {
  /** Replaces fields of the default page: load, explainError… */
  page?: Partial<EditorPage>;
  /** Projects on the fake server before the page opens; each has one file main.py with this text. */
  projects?: { id: number; name: string; text: string }[];
  /** The project open on the last visit: the page reopens it. */
  remembered?: number;
  /** The task card of a lesson, on the right of the canvas. */
  aside?: ReactNode;
}

function setup(options: SetupOptions = {}) {
  const runner = fakeRunner();
  const api = fakeApi();
  const editor = fakeEditor();
  for (const { id, name, text } of options.projects ?? []) {
    api.projects.set(id, {
      id,
      name,
      data: { format: "python", version: 1, files: { "main.py": text } },
      revision: 1,
    });
  }
  const load = vi.fn(async () => {});
  const reloadPage = vi.fn();
  const page: EditorPage = {
    load,
    getFiles: () => ({ "main.py": "print(1)" }),
    project: editor.adapter,
    ...options.page,
  };
  const view = renderRoutes(
    [
      {
        element: <RequireSession />,
        children: [
          {
            path: "/ide",
            element: (
              <Ide
                page={page}
                titleKey="titleIde"
                hasConsole
                reloadPage={reloadPage}
                runner={runner}
                createApi={() => api.api}
                createPlotApi={fakePlotApi}
                aside={options.aside}
              >
                <main>editor</main>
              </Ide>
            ),
          },
        ],
      },
    ],
    { path: "/ide", session: testSession() },
  );
  if (options.remembered !== undefined) {
    // renderRoutes clears localStorage; the shell reads it only after the session check resolves.
    localStorage.setItem(REMEMBERED_KEY, String(options.remembered));
  }
  return { runner, api, editor, page, load, reloadPage, ...view };
}

describe("Ide", () => {
  it("Start is enabled once Python and the editor are ready", async () => {
    const { runner } = setup();
    const start = await screen.findByRole("button", { name: "Старт" });
    expect(start).toHaveAttribute("aria-disabled", "true");
    act(() => runner.ready());
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled");
      expect(screen.getByRole("log")).toBeEmptyDOMElement();
    });
  });

  it("the toolbar has no Python status: Start itself shows that the program can run", async () => {
    const { runner } = setup();
    await screen.findByRole("button", { name: "Старт" });
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    expect(screen.queryByText("Готов")).toBeNull();
  });

  it("Start runs the program, Stop waits for its end", async () => {
    const { runner } = setup();
    await screen.findByRole("button", { name: "Старт" });
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    await runStarted(runner);
    expect(runner.runs.length).toBe(1);
    const stop = await screen.findByRole("button", { name: "Стоп" });
    expect(stop).not.toHaveAttribute("aria-disabled");
    fireEvent.click(stop);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Стоп" })).toHaveAttribute("aria-disabled", "true"),
    );
    expect(within(screen.getByRole("log")).getByText(/Остановка…/)).toBeTruthy();
    act(() => runner.done());
    expect(await screen.findByRole("button", { name: "Старт" })).toBeTruthy();
  });

  describe("a program that calls input()", () => {
    /** Starts a program, which then asks a question. */
    async function asked(prompt: string) {
      const { runner } = setup();
      await screen.findByRole("button", { name: "Старт" });
      act(() => runner.ready());
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
      );
      fireEvent.click(screen.getByRole("button", { name: "Старт" }));
      await runStarted(runner);
      act(() => runner.ask(prompt));
      return runner;
    }

    it.fails("the student types the answer in the console and presses Enter", async () => {
      const runner = await asked("Как тебя зовут? ");
      const field = screen.getByRole("textbox", { name: "Как тебя зовут?" });
      expect(field).toHaveFocus();
      fireEvent.change(field, { target: { value: "Макс" } });
      fireEvent.keyDown(field, { key: "Enter" });
      expect(runner.answers).toEqual(["Макс"]);
      expect(screen.queryByRole("textbox", { name: "Как тебя зовут?" })).toBeNull();
      await waitFor(() => expect(screen.getByRole("log")).toHaveTextContent("Как тебя зовут? Макс"));
    });

    it.fails("an empty answer is an answer too, and a question without words has a name", async () => {
      const runner = await asked("");
      expect(screen.getByRole("textbox", { name: "Ответ программе" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Ответить" }));
      expect(runner.answers).toEqual([""]);
    });

    it.fails("Stop takes the question away", async () => {
      const runner = await asked("Высота: ");
      expect(screen.getByRole("textbox", { name: "Высота:" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Стоп" }));
      expect(runner.stops).toBe(1);
      expect(screen.queryByRole("textbox", { name: "Высота:" })).toBeNull();
    });

    it.fails("a closed console opens for the question", async () => {
      const runner = await asked("Первый: ");
      fireEvent.click(screen.getByRole("button", { name: "Ответить" }));
      fireEvent.click(screen.getByRole("button", { name: "Консоль" }));
      expect(screen.queryByRole("log")).toBeNull();
      act(() => runner.ask("Второй: "));
      expect(screen.getByRole("textbox", { name: "Второй:" })).toBeInTheDocument();
    });
  });

  it("the IDE header holds the project, Start and Clear plot; the account is in the main header", async () => {
    setup();
    const header = await screen.findByRole("toolbar", { name: "Программа и проект" });
    expect(within(header).getByRole("button", { name: /Без названия/ })).toBeTruthy();
    expect(within(header).getByRole("button", { name: "Старт" })).toBeTruthy();
    expect(within(header).getByRole("button", { name: "Очистить плот" })).toBeTruthy();
    expect(within(header).queryByRole("button", { name: /Steve/ })).toBeNull();
    expect(within(header).queryByRole("link", { name: "Atlantic School" })).toBeNull();
  });

  it("without a lesson there is no task panel", async () => {
    setup();
    await screen.findByRole("button", { name: "Старт" });
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
  });

  it("a lesson's task card stands on the right of the canvas", async () => {
    setup({ aside: <p>Построй башню</p> });
    const panel = await screen.findByRole("complementary", { name: "Урок" });
    expect(within(panel).getByText("Построй башню")).toBeTruthy();
    expect(screen.getByRole("separator", { name: "Изменить ширину урока" })).toBeTruthy();
  });

  it("a task card without a collapse button does not collapse from its width handle", async () => {
    setup({ aside: <p>Построй башню</p> });
    await screen.findByRole("complementary", { name: "Урок" });
    const handle = screen.getByRole("separator", { name: "Изменить ширину урока" });
    fireEvent.keyDown(handle, { key: "Enter" });
    fireEvent.doubleClick(handle);
    expect(screen.getByRole("separator", { name: "Изменить ширину урока" })).toBeTruthy();
    expect(
      within(screen.getByRole("complementary", { name: "Урок" })).getByText("Построй башню"),
    ).toBeTruthy();
  });

  it("the page shows the school, the nick and the project", async () => {
    setup();
    expect(await screen.findByRole("link", { name: "Atlantic School" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Steve/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Без названия/ })).toBeTruthy();
    expect(document.title).toBe("Atlantic School IDE");
  });

  it("leaving the page ends the runner", async () => {
    const { runner, unmount } = setup();
    await screen.findByRole("button", { name: "Старт" });
    const before = runner.disposed;
    unmount();
    expect(runner.disposed).toBe(before + 1);
  });

  it("the console has a name in the student's language", async () => {
    setup();
    expect(await screen.findByRole("region", { name: "Консоль" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    expect(await screen.findByRole("region", { name: "Console" })).toBeTruthy();
  });

  it("switching the language keeps the page and its runner", async () => {
    const { runner, load } = setup();
    fireEvent.click(await screen.findByRole("button", { name: /Steve/ }));
    const loads = load.mock.calls.length;
    const disposed = runner.disposed;
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    expect(await screen.findByRole("button", { name: "Executar" })).toBeTruthy();
    expect(runner.disposed).toBe(disposed);
    expect(load.mock.calls.length).toBe(loads);
  });

  it("the project of the last visit opens with the page", async () => {
    const { editor, api } = setup({
      projects: [{ id: 1, name: "Дом", text: "saved" }],
      remembered: 1,
    });
    expect(await screen.findByRole("button", { name: /Дом/ })).toBeTruthy();
    expect(screen.getByText("Сохранено")).toBeTruthy();
    expect(editor.text).toBe("saved");
    expect(api.calls).toContainEqual(["get", 1]);
  });

  it("an explained error shows the explanation and the Python line, not the traceback", async () => {
    const { runner } = setup({
      page: { explainError: () => ({ message: "Нет такого блока", technical: "ValueError: x" }) },
    });
    await screen.findByRole("button", { name: "Старт" });
    act(() =>
      runner.handlers.onError!("Traceback…", {
        type: "WrongTypeError",
        message: "x",
        code: "not_a_number",
        field: "x",
        name: null,
        line: 1,
      }),
    );
    await waitFor(() => expect(within(screen.getByRole("log")).getByText(/Нет такого блока/)).toBeTruthy());
    expect(within(screen.getByRole("log")).getByText(/Python: ValueError: x/)).toBeTruthy();
    expect(within(screen.getByRole("log")).queryByText(/Traceback/)).toBeNull();
  });

  it("while Python loads the IDE is blocked under the loading card", async () => {
    const { runner } = setup();
    const card = await screen.findByRole("status", { name: "Загрузка" });
    expect(within(card).getByText(/Загрузка/)).toBeTruthy();
    expect(
      screen.getByRole("toolbar", { name: "Программа и проект", hidden: true }).closest("[inert]"),
    ).not.toBeNull();
    act(() => runner.ready());
    await waitFor(() => expect(screen.queryByRole("status", { name: "Загрузка" })).toBeNull());
    expect(screen.getByRole("toolbar", { name: "Программа и проект" }).closest("[inert]")).toBeNull();
  });

  it("Python that fails to start: the card says why and Reload reloads the page", async () => {
    const { runner, reloadPage } = setup();
    await screen.findByRole("status", { name: "Загрузка" });
    act(() => runner.handlers.onError?.("Python не запустился: boom", null));
    const card = await screen.findByRole("alert", { name: "Не получилось загрузить" });
    expect(within(card).getByText("Не получилось загрузить")).toBeTruthy();
    expect(within(card).getByText(/boom/)).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: "Перезагрузить" }));
    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("toolbar", { name: "Программа и проект", hidden: true }).closest("[inert]"),
    ).not.toBeNull();
  });

  it("an editor that fails to load: the card says why and offers Reload", async () => {
    const { runner } = setup({
      page: { load: () => Promise.reject(new Error("no monaco")) },
    });
    act(() => runner.ready());
    const card = await screen.findByRole("alert", { name: "Не получилось загрузить" });
    expect(within(card).getByText("Редактор не загрузился: no monaco")).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Перезагрузить" })).toBeTruthy();
    await waitFor(() =>
      expect(
        within(screen.getByRole("log", { hidden: true })).getByText(/Редактор не загрузился: no monaco/),
      ).toBeTruthy(),
    );
  });

  it("the editor's Ctrl+Enter runs the program", async () => {
    let onRun = (): void => {};
    const { runner } = setup({
      page: {
        load: vi.fn(async (actions: { onRun: () => void }) => {
          onRun = actions.onRun;
        }),
      },
    });
    await screen.findByRole("button", { name: "Старт" });
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
    );
    act(() => onRun());
    await runStarted(runner);
    expect(runner.runs).toEqual([{ files: { "main.py": "print(1)" }, entry: undefined }]);
    expect(await screen.findByRole("button", { name: "Стоп" })).toBeTruthy();
  });

  it("Log out in the account menu signs out to the login page", async () => {
    const { signOut } = setup();
    fireEvent.click(await screen.findByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Выйти" }));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith("/login");
  });

  it("a project saved in another tab: the status says so and the work stays", async () => {
    const { api, editor } = setup({
      projects: [{ id: 1, name: "Дом", text: "saved" }],
      remembered: 1,
    });
    await screen.findByText("Сохранено");
    api.projects.get(1)!.revision = 5;
    act(() => editor.type("mine"));
    expect(await screen.findByText("Есть изменения")).toBeTruthy();
    fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    const status = await screen.findByText("Не сохранено");
    fireEvent.mouseEnter(status);
    fireEvent.focus(status);
    expect(
      await screen.findByText(
        "Не сохранилось: Проект уже сохранили в другой вкладке. Открой его заново в «Мои проекты».",
      ),
    ).toBeTruthy();
    expect(editor.text).toBe("mine");
    expect(api.projects.get(1)!.data.files["main.py"]).toBe("saved");
  });

  it("a named project saves by itself two seconds after a change", async () => {
    const { api, editor } = setup({
      projects: [{ id: 1, name: "Дом", text: "saved" }],
      remembered: 1,
    });
    await screen.findByText("Сохранено");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      act(() => editor.type("mine"));
      expect(screen.getByText("Есть изменения")).toBeTruthy();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1999);
      });
      expect(api.calls.some(([kind]) => kind === "update")).toBe(false);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
    } finally {
      vi.useRealTimers();
    }
    expect(await screen.findByText("Сохранено")).toBeTruthy();
    expect(api.calls).toContainEqual([
      "update",
      1,
      { data: { format: "python", version: 1, files: { "main.py": "mine" } }, revision: 1 },
    ]);
  });

  it("another project opens from My projects in the project menu", async () => {
    const { editor } = setup({
      projects: [
        { id: 1, name: "Дом", text: "saved" },
        { id: 2, name: "Башня", text: "tower" },
      ],
      remembered: 1,
    });
    fireEvent.click(await screen.findByRole("button", { name: /Дом/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Мои проекты" }));
    fireEvent.click(await screen.findByText("Башня"));
    expect(await screen.findByRole("button", { name: /Башня/ })).toBeTruthy();
    expect(editor.text).toBe("tower");
    expect(localStorage.getItem(REMEMBERED_KEY)).toBe("2");
  });

  it("leaving the page ends the editor too", async () => {
    const dispose = vi.fn();
    const { unmount } = setup({ page: { dispose } });
    await screen.findByRole("button", { name: "Старт" });
    const before = dispose.mock.calls.length;
    unmount();
    expect(dispose).toHaveBeenCalledTimes(before + 1);
  });

  it("in StrictMode the editor is ended before it loads again", async () => {
    const order: string[] = [];
    setup({
      page: {
        load: vi.fn(async () => {
          order.push("load");
        }),
        dispose: () => order.push("dispose"),
      },
    });
    await screen.findByRole("button", { name: "Старт" });
    expect(order).toEqual(["load", "dispose", "load"]);
  });
});
