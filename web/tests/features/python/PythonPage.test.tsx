// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import type { Session } from "../../../src/core/auth.ts";
import { FALLBACK_RULES } from "../../../src/core/python-project.ts";
import type { PythonRules } from "../../../src/core/python-project.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { RequireSession } from "../../../src/features/auth/session.tsx";
import { lessonsOf } from "../../../src/features/lessons/catalog.ts";
import type { Monaco } from "../../../src/features/python/monaco-kit.ts";
import { PythonPage } from "../../../src/features/python/PythonPage.tsx";
import { fakeApi } from "../../components/fake-projects.ts";
import { MC_API } from "../../core/ide/mc-api-fixture.ts";
import { renderRoutes, testSession } from "../../render.tsx";
import { fakePlotApi, fakeRunner, runStarted } from "../ide/fake-runner.ts";
import { fakeLangClient, fakeMonaco } from "./fake-monaco.ts";

/** Where project-session remembers the open Python project. */
const REMEMBERED_KEY = "mcide:project:python:user-1";

interface SetupOptions {
  locale?: Locale;
  session?: Session | null;
  /** Projects on the fake server: name -> text of each file. */
  projects?: { id: number; name: string; files: Record<string, string> }[];
  /** The project of the last visit: the page opens it. */
  remembered?: number;
  /** FALLBACK_RULES by default. */
  rules?: PythonRules;
  /** fakeLangClient() (not ready) by default. */
  jedi?: ReturnType<typeof fakeLangClient>;
  /** "/ide" by default. */
  path?: string;
  /** Put into localStorage after the render (renderRoutes clears it): a "reload". */
  storage?: Record<string, string>;
}

function setup(options: SetupOptions = {}) {
  const runner = fakeRunner();
  const api = fakeApi();
  const monaco = fakeMonaco();
  const jedi = options.jedi ?? fakeLangClient();
  for (const { id, name, files } of options.projects ?? []) {
    api.projects.set(id, {
      id,
      name,
      data: { format: "python", version: 1, files },
      revision: 1,
    });
  }
  const view = renderRoutes(
    [
      {
        element: <RequireSession />,
        children: [
          {
            path: "/ide",
            element: (
              <PythonPage
                runner={runner}
                createApi={() => api.api}
                createPlotApi={fakePlotApi}
                editorOptions={{
                  loadMonaco: () => Promise.resolve(monaco.asMonaco as unknown as Monaco),
                  rules: Promise.resolve(options.rules ?? FALLBACK_RULES),
                  loadMcApi: () => Promise.resolve(MC_API),
                  startLangClient: () => jedi,
                }}
              />
            ),
          },
        ],
      },
      { path: "/login", element: <p>login</p> },
    ],
    {
      path: options.path ?? "/ide",
      session: options.session === undefined ? testSession() : options.session,
      locale: options.locale ?? "ru",
    },
  );
  if (options.remembered !== undefined) {
    // renderRoutes clears localStorage; the shell reads it only after the session check resolves.
    localStorage.setItem(REMEMBERED_KEY, String(options.remembered));
  }
  for (const [key, value] of Object.entries(options.storage ?? {})) {
    localStorage.setItem(key, value);
  }
  return { runner, api, monaco, jedi, ...view };
}

/** Waits for the page: the tab of main.py. */
function pageLoaded(): Promise<HTMLElement> {
  return screen.findByRole("tab", { name: "main.py" }, { timeout: 15_000 });
}

/** The tab of a file. */
function fileTab(name: string): HTMLElement {
  return screen.getByRole("tab", { name });
}

/** The name of the selected tab. */
function openTab(): string {
  const selected = screen.getAllByRole("tab").find((tab) => tab.getAttribute("aria-selected") === "true");
  // Astryx draws the label twice (the visible text and a hidden copy for the width), so read the value.
  return selected?.getAttribute("data-tab-value") ?? "";
}

/** Python is ready and Start is enabled. */
async function readyToRun(runner: ReturnType<typeof fakeRunner>): Promise<void> {
  act(() => runner.ready());
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
  );
}

/** Picks Português in the account menu. */
async function switchToPortuguese(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
}

describe("PythonPage", { timeout: 20_000 }, () => {
  it("labels Python MC and opens saved programs directly from its toolbar", async () => {
    const { runner } = setup();
    await pageLoaded();
    await readyToRun(runner);
    expect(screen.getByText("Python MC")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Мои проекты" }));
    expect(await screen.findByText("Пока нет сохранённых проектов.")).toBeVisible();
  });

  it("a lesson in the address opens next to the editor with its own program", async () => {
    const { monaco } = setup({ path: "/ide?lesson=py-variables" });
    await pageLoaded();
    const panel = await screen.findByRole("complementary", { name: "Урок" });
    expect(within(panel).getByText("Фонарь по адресу")).toBeTruthy();
    await waitFor(() => expect(monaco.model("main.py")!.getValue()).toContain("x = 2"));
  });

  it.fails("keeps a bookmarked Python workshop accessible outside the beginner course", async () => {
    setup({ path: "/ide?lesson=py-modules" });
    await pageLoaded();
    const panel = await screen.findByRole("complementary", { name: "Урок" });
    expect(within(panel).getByText("Своя библиотека")).toBeVisible();
    expect(lessonsOf("python").some((lesson) => lesson.id === "py-modules")).toBe(false);
  });

  it("the keyboard reaches file actions after the tabs and before documentation", async () => {
    setup();
    const main = await pageLoaded();
    const add = screen.getByRole("button", { name: "Новый файл" });
    const docs = screen.getByRole("button", { name: "Документация" });
    expect(main.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(add.compareDocumentPosition(docs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("the page opens an empty main.py", async () => {
    const { monaco } = setup();
    await pageLoaded();
    expect(openTab()).toBe("main.py");
    expect(monaco.model("main.py")!.getValue()).toBe("");
    expect(document.title).toBe("Atlantic School IDE");
    expect(screen.getByRole("log")).toBeTruthy();
  });

  it("the editor is light in the light theme and turns dark with the page", async () => {
    const { monaco } = setup();
    await pageLoaded();
    await waitFor(() => expect(monaco.themes.get("current")).toBe("school-light"));
    fireEvent.click(screen.getByRole("button", { name: "Тёмная тема" }));
    await waitFor(() => expect(monaco.themes.get("current")).toBe("school-dark"));
  });

  it("Start runs the open file with every file of the project", async () => {
    const files = { "main.py": "import house", "house.py": "x = 1" };
    const { runner } = setup({ projects: [{ id: 1, name: "Дом", files }], remembered: 1 });
    await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 });
    fireEvent.click(fileTab("house.py"));
    expect(openTab()).toBe("house.py");
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    await runStarted(runner);
    expect(runner.runs[0]!.entry).toBe("house.py");
    expect(runner.runs[0]!.files).toEqual(files);
  });

  it("without a session the page goes to the login page with next", async () => {
    const { router } = setup({ session: null });
    expect(await screen.findByText("login")).toBeTruthy();
    expect(router.state.location.search).toBe("?next=%2Fide");
  });

  it("leaving the page closes the editor, its files and Jedi", async () => {
    const { monaco, jedi, runner, unmount } = setup();
    await pageLoaded();
    unmount();
    expect(monaco.liveModels()).toEqual([]);
    expect(monaco.editors.every((editor) => editor.isDisposed())).toBe(true);
    expect(jedi.disposed).toBeGreaterThanOrEqual(1);
    expect(runner.disposed).toBeGreaterThanOrEqual(1);
  });

  it("a new file opens empty and Start runs it", async () => {
    const { runner, monaco } = setup();
    await pageLoaded();
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));
    const field = await screen.findByRole("textbox", { name: "Новый файл" });
    fireEvent.change(field, { target: { value: "house" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 })).toBeTruthy();
    expect(openTab()).toBe("house.py");
    expect(monaco.model("house.py")!.getValue()).toBe("");
    expect(screen.queryByRole("textbox", { name: "Новый файл" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    await runStarted(runner);
    expect(runner.runs[0]!.entry).toBe("house.py");
    expect(Object.keys(runner.runs[0]!.files)).toEqual(["main.py", "house.py"]);
  });

  it("a bad file name is explained and no file is made", async () => {
    const { runner, monaco } = setup();
    await pageLoaded();
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));
    const field = await screen.findByRole("textbox", { name: "Новый файл" });
    fireEvent.change(field, { target: { value: "2house" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(
      await screen.findByText("Имя файла: латинские буквы, цифры и _, не с цифры. Например, house.py"),
    ).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Новый файл" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "2house.py" })).toBeNull();
    expect(monaco.liveModels()).toEqual(["main.py"]);
  });

  it("a file named like a Python module is refused", async () => {
    const { runner } = setup();
    await pageLoaded();
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));
    const field = await screen.findByRole("textbox", { name: "Новый файл" });
    fireEvent.change(field, { target: { value: "random" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(
      await screen.findByText(
        "Так называется модуль Python «random», он перестанет работать. Выбери другое имя.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "random.py" })).toBeNull();
  });

  it("a file that exists is not made twice", async () => {
    const { runner } = setup({
      projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }],
      remembered: 1,
    });
    await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 });
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));
    const field = await screen.findByRole("textbox", { name: "Новый файл" });
    fireEvent.change(field, { target: { value: "house" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await screen.findByText("Такой файл уже есть.")).toBeTruthy();
    expect(screen.getAllByRole("tab", { name: "house.py" })).toHaveLength(1);
  });

  it("no more files than the rules allow", async () => {
    const { runner } = setup({ rules: { ...FALLBACK_RULES, max_files: 1 } });
    await pageLoaded();
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));
    const field = await screen.findByRole("textbox", { name: "Новый файл" });
    fireEvent.change(field, { target: { value: "house" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await screen.findByText("В проекте может быть не больше 1 файлов.")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull();
  });

  it("Escape leaves the name and makes no file", async () => {
    const { runner, monaco } = setup();
    await pageLoaded();
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));
    const field = await screen.findByRole("textbox", { name: "Новый файл" });
    fireEvent.change(field, { target: { value: "house" } });
    fireEvent.keyDown(field, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Новый файл" })).toBeNull());
    expect(screen.getByRole("button", { name: "Новый файл" })).toBeTruthy();
    expect(monaco.liveModels()).toEqual(["main.py"]);
  });

  it("the open file is renamed and keeps its text", async () => {
    const { runner, monaco } = setup({
      projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }],
      remembered: 1,
    });
    await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 });
    await readyToRun(runner);
    fireEvent.click(fileTab("house.py"));
    fireEvent.click(screen.getByRole("button", { name: "Переименовать файл" }));
    const field = await screen.findByRole("textbox", { name: "Переименовать файл" });
    expect(field).toHaveValue("house.py");
    fireEvent.change(field, { target: { value: "tower" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await screen.findByRole("tab", { name: "tower.py" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull();
    expect(openTab()).toBe("tower.py");
    expect(monaco.model("tower.py")!.getValue()).toBe("x = 1");
    expect(monaco.model("house.py")).toBeUndefined();
  });

  it("the open file is deleted only after the student agrees", async () => {
    const { runner, monaco } = setup({
      projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }],
      remembered: 1,
    });
    await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 });
    await readyToRun(runner);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());
    fireEvent.click(fileTab("house.py"));
    fireEvent.click(screen.getByRole("button", { name: "Удалить файл" }));
    expect(confirm).toHaveBeenCalledWith("Удалить файл «house.py»? Вернуть его не получится.");
    expect(fileTab("house.py")).toBeTruthy();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Удалить файл" }));
    await waitFor(() => expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull());
    expect(openTab()).toBe("main.py");
    expect(monaco.model("house.py")).toBeUndefined();
  });

  it("main.py has no rename and delete; another file has", async () => {
    setup({
      projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }],
      remembered: 1,
    });
    await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 });
    expect(openTab()).toBe("main.py");
    expect(screen.queryByRole("button", { name: "Переименовать файл" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Удалить файл" })).toBeNull();
    fireEvent.click(fileTab("house.py"));
    expect(screen.getByRole("button", { name: "Переименовать файл" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Удалить файл" })).toBeTruthy();
  });

  it("the Documentation panel shows what mc offers and remembers it is open", async () => {
    setup();
    await pageLoaded();
    fireEvent.click(screen.getByRole("button", { name: "Документация" }));
    expect(await screen.findByRole("heading", { name: "Что умеет mc" })).toBeTruthy();
    fireEvent.click(await screen.findByText("mc.utils"));
    fireEvent.click(await screen.findByText("wait"));
    expect(await screen.findByText("mc.utils.wait(seconds)")).toBeTruthy();
    expect(screen.getByText("Ждёт столько секунд, сколько скажешь. «Стоп» прерывает ожидание.")).toBeTruthy();
    expect(localStorage.getItem("mcide.docsOpen")).toBe("1");
    fireEvent.click(screen.getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Что умеет mc" })).toBeNull());
    expect(localStorage.getItem("mcide.docsOpen")).toBe("0");
  });

  it("a search in the Documentation opens the module it finds a function in", async () => {
    setup({ storage: { "mcide.docsOpen": "1" } });
    await pageLoaded();
    await screen.findByText("mc.utils");
    fireEvent.change(screen.getByPlaceholderText("Поиск модуля или функции…"), { target: { value: "wait" } });
    await screen.findByText("wait");
    expect(screen.getByRole("button", { name: /mc\.utils/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByText("mc.player")).toBeNull();
  });

  it("the Documentation panel left open is open after a reload", async () => {
    setup({ storage: { "mcide.docsOpen": "1" } });
    await pageLoaded();
    expect(await screen.findByRole("heading", { name: "Что умеет mc" })).toBeTruthy();
  });

  it("the Documentation panel switches to the language picked", async () => {
    setup({ storage: { "mcide.docsOpen": "1" } });
    await pageLoaded();
    fireEvent.click(await screen.findByText("mc.utils"));
    fireEvent.click(await screen.findByText("wait"));
    await screen.findByText("Ждёт столько секунд, сколько скажешь. «Стоп» прерывает ожидание.");
    await switchToPortuguese();
    expect(await screen.findByRole("heading", { name: "O que o mc sabe fazer" })).toBeTruthy();
    expect(
      await screen.findByText("Espera quantos segundos você disser. «Parar» interrompe a espera."),
    ).toBeTruthy();
    expect(fileTab("main.py")).toBeTruthy();
  });

  it("the hints of mc speak the student's language, also after a switch", async () => {
    const { monaco } = setup();
    await pageLoaded();
    await waitFor(async () => {
      const place = (await monaco.complete("mc.world.")).find((item) => item.label === "place");
      expect(place?.documentation).toContain("Ставит блок в точку (x, y, z).");
    });
    await switchToPortuguese();
    await waitFor(async () => {
      const place = (await monaco.complete("mc.world.")).find((item) => item.label === "place");
      expect(place?.documentation).toContain("Coloca um bloco no ponto (x, y, z).");
    });
  });

  it("a mistake is underlined before a run, in the language picked", async () => {
    const jedi = fakeLangClient({
      ready: true,
      answers: {
        check: [
          {
            kind: "unknown_name",
            line: 1,
            column: 1,
            end_line: 1,
            end_column: 6,
            message: "",
            name: "pirnt",
            suggestion: "print",
            where: null,
          },
        ],
      },
    });
    const { monaco } = setup({ jedi });
    await pageLoaded();
    await waitFor(() =>
      expect(monaco.markers("main.py").map((marker) => marker.message)).toEqual([
        "Имя «pirnt» нигде не задано: опечатка или переменная без значения? Может быть, «print»?",
      ]),
    );
    await switchToPortuguese();
    await waitFor(() =>
      expect(monaco.markers("main.py").map((marker) => marker.message)).toEqual([
        "O nome «pirnt» não foi definido em lugar nenhum: erro de digitação ou variável sem valor? Será «print»?",
      ]),
    );
  });

  it("a name left by the focus closes and makes no file", async () => {
    const { monaco } = setup();
    await pageLoaded();
    fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));
    const input = screen.getByRole("textbox", { name: "Новый файл" });
    fireEvent.change(input, { target: { value: "house" } });
    fireEvent.blur(input);
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Новый файл" })).toBeNull());
    expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull();
    expect(monaco.liveModels()).toEqual(["main.py"]);
  });

  it("a run error is explained in the student's language, the traceback below", async () => {
    const { runner } = setup();
    await pageLoaded();
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    await runStarted(runner);
    act(() =>
      runner.handlers.onError!(
        'Traceback (most recent call last):\n  File "main.py", line 2, in <module>\nWrongTypeError: x must be a number',
        {
          type: "WrongTypeError",
          message: "x must be a number",
          code: "not_a_number",
          field: "x",
          name: null,
          line: 2,
        },
      ),
    );
    const log = within(screen.getByRole("log"));
    await waitFor(() =>
      expect(
        log.getByText("Здесь (x) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст."),
      ).toBeTruthy(),
    );
    expect(log.getByText(/^Python: Traceback \(most recent call last\):/)).toBeTruthy();
  });

  it("a misspelt name is explained with the name, in the language picked", async () => {
    const { runner } = setup();
    await pageLoaded();
    act(() => runner.ready());
    await switchToPortuguese();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Executar" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Executar" }));
    await runStarted(runner);
    act(() =>
      runner.handlers.onError!(
        "Traceback (most recent call last):\n  File \"main.py\", line 1, in <module>\nNameError: name 'pirnt' is not defined",
        {
          type: "NameError",
          message: "name 'pirnt' is not defined",
          code: null,
          field: null,
          name: "pirnt",
          line: 1,
        },
      ),
    );
    await waitFor(() =>
      expect(
        within(screen.getByRole("log")).getByText(
          "O Python não conhece o nome «pirnt». Confira se não há erro de digitação e se você deu um valor a ele antes.",
        ),
      ).toBeTruthy(),
    );
  });

  it("a run error takes the cursor to its line in the file that ran", async () => {
    const files = {
      "main.py": "import house\nhouse.build()\n",
      "house.py": 'def build():\n    mc.world.place("a", 0, 0, "stone")\n',
    };
    const { runner, monaco } = setup({ projects: [{ id: 1, name: "Дом", files }], remembered: 1 });
    await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 });
    await readyToRun(runner);
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    await runStarted(runner);
    expect(runner.runs[0]!.entry).toBe("main.py");
    fireEvent.click(fileTab("house.py"));
    expect(openTab()).toBe("house.py");
    act(() =>
      runner.handlers.onError!(
        'Traceback (most recent call last):\n  File "main.py", line 2, in <module>\n  File "house.py", line 2, in build\nWrongTypeError: x must be a number',
        {
          type: "WrongTypeError",
          message: "x must be a number",
          code: "not_a_number",
          field: "x",
          name: null,
          line: 2,
        },
      ),
    );
    await waitFor(() => expect(openTab()).toBe("main.py"));
    expect(monaco.position()).toEqual({ lineNumber: 2, column: 1 });
    expect(monaco.centeredLine()).toBe(2);
  });
});
