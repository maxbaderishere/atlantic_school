import { describe, expect, it } from "vitest";
import type { ConsoleLog } from "../../../src/components/console-log.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { uiText } from "../../../src/core/shared/ui-text.ts";
import type { UiText } from "../../../src/core/shared/ui-text.ts";
import { createRunSession, statusTooltip } from "../../../src/features/ide/run-session.ts";
import type { RunPage } from "../../../src/features/ide/run-session.ts";
import { fakeRunner } from "./fake-runner.ts";

function setup(extra: Partial<RunPage> = {}) {
  const runner = fakeRunner();
  const lines: [string, string][] = [];
  const log: ConsoleLog = {
    write: (text, kind = "stdout") => void lines.push([kind, text]),
    system: (text) => void lines.push(["system", `${text}\n`]),
    error: (text) => void lines.push(["error", text.endsWith("\n") ? text : `${text}\n`]),
    clear: () => void lines.push(["clear", ""]),
  };
  const page: RunPage = { getFiles: () => ({ "main.py": "print(1)" }), ...extra };
  const state: { text: UiText } = { text: uiText("ru") };
  const session = createRunSession({ runner, getText: () => state.text, log, page });
  return { runner, lines, session, state };
}

const details: ErrorDetails = {
  type: "WrongTypeError",
  message: "x",
  code: "not_a_number",
  field: "x",
  name: null,
  line: 1,
};

describe("run session", () => {
  it("Run is possible once Python and the editor are both ready", () => {
    const { runner, lines, session } = setup();
    session.start("t");
    runner.ready();
    expect(session.getSnapshot().canRun).toBe(false);
    session.editorLoaded();
    expect(session.getSnapshot().canRun).toBe(true);
    expect(lines).toContainEqual(["system", "Загрузка Python…\n"]);
    expect(lines).toContainEqual(["system", "Python готов. Нажми «Старт» или Ctrl+Enter.\n"]);
  });

  it.fails("the console stays empty until the program writes: starting Python is not its business", () => {
    const { runner, lines, session } = setup();
    session.start("t");
    runner.ready();
    session.editorLoaded();
    expect(lines).toEqual([]);
  });

  it("run clears the console and runs the entry file of the page", () => {
    const { runner, lines, session } = setup({ getEntry: () => "house.py" });
    session.start("t");
    runner.ready();
    session.editorLoaded();
    const before = lines.length;
    session.run();
    expect(runner.runs[0]).toEqual({ files: { "main.py": "print(1)" }, entry: "house.py" });
    expect(lines[before]).toEqual(["clear", ""]);
    expect(session.getSnapshot()).toMatchObject({ running: true, canRun: false });
  });

  it("Stop waits for the end of the program", () => {
    const { runner, lines, session } = setup();
    session.start("t");
    runner.ready();
    session.editorLoaded();
    session.run();
    session.stop();
    expect(runner.stops).toBe(1);
    expect(session.getSnapshot().stopDisabled).toBe(true);
    expect(lines).toContainEqual(["system", "Остановка…\n"]);
    runner.done();
    expect(session.getSnapshot()).toMatchObject({ running: false, canRun: true });
  });

  it("an explained error shows the message and the Python line below", () => {
    const { runner, lines, session } = setup({
      explainError: () => ({ message: "Нет такого блока", technical: "ValueError: x" }),
    });
    session.start("t");
    runner.handlers.onError!("Traceback…", details);
    expect(lines).toContainEqual(["error", "Нет такого блока\n"]);
    expect(lines).toContainEqual(["system", "Python: ValueError: x\n"]);
  });

  it("no explanation shows the traceback", () => {
    const { runner, lines, session } = setup();
    session.start("t");
    runner.handlers.onError!("Traceback…", details);
    expect(lines).toContainEqual(["error", "Traceback…\n"]);
  });

  it("Python failing to start turns the dot red and disables Run", () => {
    const { runner, session } = setup();
    session.start("t");
    runner.ready();
    session.editorLoaded();
    runner.handlers.onError!("boom", null);
    const snapshot = session.getSnapshot();
    expect(snapshot.python).toEqual({ state: "error", reason: "pythonFailed", error: "boom" });
    expect(snapshot.canRun).toBe(false);
    expect(statusTooltip(snapshot.python, uiText("ru"))).toBe("Python не запустился: boom");
  });

  it("a page that is not isolated says Run is unavailable", () => {
    const { runner, lines, session } = setup();
    runner.startResult = false;
    expect(session.start("t")).toBe(false);
    expect(lines).toContainEqual([
      "system",
      "Запуск программ недоступен: обнови страницу или сообщи учителю.\n",
    ]);
  });

  it("an editor that fails to load turns the dot red", () => {
    const { session } = setup();
    session.editorFailed(new Error("no monaco"));
    expect(statusTooltip(session.getSnapshot().python, uiText("ru"))).toBe(
      "Редактор не загрузился: no monaco",
    );
  });

  it("messages follow the language switched meanwhile", () => {
    const { runner, lines, session, state } = setup();
    session.start("t");
    state.text = uiText("pt-br");
    runner.ready();
    expect(lines.at(-1)).toEqual(["system", "Python pronto. Clique em «Executar» ou Ctrl+Enter.\n"]);
  });

  it("reports how each run ended", () => {
    const { runner, session } = setup();
    session.start("t");
    runner.ready();
    session.editorLoaded();
    expect(session.getSnapshot().lastRun).toBeNull();
    session.run();
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 1, outcome: "ok" });
    session.run();
    runner.handlers.onError!("Traceback…", details);
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 2, outcome: "error" });
    session.run();
    session.stop();
    runner.handlers.onStopped!();
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 3, outcome: "stopped" });
  });

  it("a stop outweighs an error of the same run", () => {
    const { runner, session } = setup();
    session.start("t");
    runner.ready();
    session.editorLoaded();
    session.run();
    runner.handlers.onError!("Traceback…", details);
    runner.handlers.onStopped!();
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 1, outcome: "stopped" });
  });

  it("dispose ends the runner", () => {
    const { runner, session } = setup();
    session.dispose();
    expect(runner.disposed).toBe(1);
  });
});
