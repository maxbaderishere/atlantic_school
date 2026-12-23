// Harness of the lesson-mode scenarios: the Python IDE page with the fixture lessons.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";

import type { Session } from "../../../src/core/auth.ts";
import type { SentCommand } from "../../../src/core/protocol.ts";
import type { TaskChecks } from "../../../src/core/lessons/check.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { RequireSession } from "../../../src/features/auth/session.tsx";
import { Ide } from "../../../src/features/ide/Ide.tsx";
import type { EditorPage } from "../../../src/features/ide/Ide.tsx";
import { fakeApi, fakeEditor } from "../../components/fake-projects.ts";
import { renderRoutes, testSession } from "../../render.tsx";
import { fakePlotApi, fakeRunner, runStarted } from "../ide/fake-runner.ts";
import { fixtureLessons } from "./lesson-fixtures.ts";

export interface SetupLessonsOptions {
  lessons?: ReturnType<typeof fixtureLessons>;
  path?: string;
  locale?: Locale;
  session?: Session;
  /** Projects on the fake server; each has one file main.py with this text. */
  projects?: { id: number; name: string; text: string }[];
  /** The project open on the last visit. */
  remembered?: number;
  /** Pairs put in localStorage after the render: a "reload" of the page. */
  storage?: Record<string, string>;
  taskChecks?: TaskChecks;
}

/** Renders the Python IDE page with the fixture lessons; returns the fakes and the router. */
export function setupLessons(options: SetupLessonsOptions = {}) {
  const session = options.session ?? testSession();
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
  const page: EditorPage = {
    load: vi.fn(async () => {}),
    getFiles: () => ({ "main.py": "print(1)" }),
    project: editor.adapter,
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
                runner={runner}
                createApi={() => api.api}
                createPlotApi={fakePlotApi}
                lessons={options.lessons ?? fixtureLessons()}
                taskChecks={options.taskChecks}
              >
                <main>editor</main>
              </Ide>
            ),
          },
        ],
      },
    ],
    { path: options.path ?? "/ide", locale: options.locale, session },
  );
  if (options.remembered !== undefined) {
    localStorage.setItem(`mcide:project:python:${session.user.id}`, String(options.remembered));
  }
  for (const [key, value] of Object.entries(options.storage ?? {})) {
    localStorage.setItem(key, value);
  }
  return { runner, api, editor, ...view };
}

/** The IDE header toolbar. */
export function toolbar(): Promise<HTMLElement> {
  return screen.findByRole("toolbar", { name: "Программа и проект" });
}

/** The lesson panel on the right, by its accessible name. */
export function lessonPanel(name = "Урок"): Promise<HTMLElement> {
  return screen.findByRole("complementary", { name });
}

/** Clicks the lesson button of the toolbar and returns the opened dialog. */
export async function openPicker(button = "Урок", title = "Уроки"): Promise<HTMLElement> {
  const bar = await toolbar();
  const target = within(bar).getByRole("button", { name: button });
  fireEvent.click(target);
  return screen.findByRole("dialog", { name: title });
}

/** Makes Python ready and waits until Start can be pressed. */
export async function readyToRun(runner: ReturnType<typeof fakeRunner>): Promise<void> {
  await screen.findByRole("button", { name: "Старт" });
  act(() => runner.ready());
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
  );
}

/** Presses Start and ends the run the way `outcome` says. */
export async function runProgram(
  runner: ReturnType<typeof fakeRunner>,
  outcome: "ok" | "error" | "stopped",
  commands: SentCommand[] = [],
): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: "Старт" }));
  await runStarted(runner);
  if (outcome === "error") {
    act(() =>
      runner.handlers.onError!("Traceback…", {
        type: "NameError",
        message: "x",
        code: null,
        field: null,
        name: "x",
        line: 1,
      }),
    );
  } else if (outcome === "stopped") {
    fireEvent.click(await screen.findByRole("button", { name: "Стоп" }));
    act(() => runner.handlers.onStopped!());
  }
  act(() => runner.done(commands));
}

/** A copy of the whole localStorage. */
export function savedStorage(): Record<string, string> {
  const copy: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key !== null) copy[key] = localStorage.getItem(key) ?? "";
  }
  return copy;
}
