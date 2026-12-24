import { describe, expect, it, vi } from "vitest";
import type { ConsoleLog } from "../../../src/components/console-log.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { uiText } from "../../../src/core/shared/ui-text.ts";
import type { UiText } from "../../../src/core/shared/ui-text.ts";
import { createRunSession, statusTooltip } from "../../../src/features/ide/run-session.ts";
import type { RunPage } from "../../../src/features/ide/run-session.ts";
import { fakeRunner } from "./fake-runner.ts";

function setup(extra: Partial<RunPage> = {}, checkPlayer: () => Promise<void> = async () => {}) {
  const onRefused = vi.fn();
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
  const session = createRunSession({ runner, getText: () => state.text, log, page, checkPlayer, onRefused });
  return { runner, lines, session, state, onRefused };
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
    const { runner, session } = setup();
    session.start(async () => "t");
    runner.ready();
    expect(session.getSnapshot().canRun).toBe(false);
    session.editorLoaded();
    expect(session.getSnapshot().canRun).toBe(true);
  });

  it("the console stays empty until the program writes: starting Python is not its business", () => {
    const { runner, lines, session } = setup();
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    expect(lines).toEqual([]);
  });

  it("run clears the console and runs the entry file of the page", async () => {
    const { runner, lines, session } = setup({ getEntry: () => "house.py" });
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    const before = lines.length;
    await session.run();
    expect(runner.runs[0]).toEqual({ files: { "main.py": "print(1)" }, entry: "house.py" });
    expect(lines[before]).toEqual(["clear", ""]);
    expect(session.getSnapshot()).toMatchObject({ running: true, canRun: false });
  });

  it("Stop waits for the end of the program", async () => {
    const { runner, lines, session } = setup();
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    await session.run();
    session.stop();
    expect(runner.stops).toBe(1);
    expect(session.getSnapshot().stopDisabled).toBe(true);
    expect(lines).toContainEqual(["system", "Остановка…\n"]);
    runner.done();
    expect(session.getSnapshot()).toMatchObject({ running: false, canRun: true });
  });

  it("a question and its answer stay in the console, as in a terminal", async () => {
    const { runner, lines, session } = setup();
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    await session.run();
    runner.ask("Высота: ");
    expect(session.getSnapshot().question).toBe("Высота: ");
    session.answer("7");
    session.answer("8"); // nobody asks any more
    expect(runner.answers).toEqual(["7"]);
    expect(session.getSnapshot().question).toBeNull();
    expect(lines.slice(-2)).toEqual([
      ["stdout", "Высота: "],
      ["stdout", "7\n"],
    ]);
  });

  it("a program that asks again after Stop can be stopped again", async () => {
    const { runner, session } = setup();
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    await session.run();
    runner.ask("Высота: ");
    session.stop();
    expect(session.getSnapshot()).toMatchObject({ question: null, stopDisabled: true });
    runner.ask("Высота: ");
    expect(session.getSnapshot().stopDisabled).toBe(false);
  });

  it("an explained error shows the message and the Python line below", () => {
    const { runner, lines, session } = setup({
      explainError: () => ({ message: "Нет такого блока", technical: "ValueError: x" }),
    });
    session.start(async () => "t");
    runner.handlers.onError!("Traceback…", details);
    expect(lines).toContainEqual(["error", "Нет такого блока\n"]);
    expect(lines).toContainEqual(["system", "Python: ValueError: x\n"]);
  });

  it("no explanation shows the traceback", () => {
    const { runner, lines, session } = setup();
    session.start(async () => "t");
    runner.handlers.onError!("Traceback…", details);
    expect(lines).toContainEqual(["error", "Traceback…\n"]);
  });

  it("Python failing to start turns the dot red and disables Run", () => {
    const { runner, session } = setup();
    session.start(async () => "t");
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
    expect(session.start(async () => "t")).toBe(false);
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

  it("messages follow the language switched meanwhile", async () => {
    const { runner, lines, session, state } = setup();
    session.start(async () => "t");
    state.text = uiText("pt-br");
    runner.ready();
    session.editorLoaded();
    await session.run();
    runner.handlers.onStopped!();
    expect(lines.at(-1)).toEqual(["system", "Programa parado.\n"]);
  });

  it("reports how each run ended", async () => {
    const { runner, session } = setup();
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    expect(session.getSnapshot().lastRun).toBeNull();
    await session.run();
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 1, outcome: "ok", commands: [] });
    await session.run();
    runner.handlers.onError!("Traceback…", details);
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 2, outcome: "error", commands: [] });
    await session.run();
    session.stop();
    runner.handlers.onStopped!();
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 3, outcome: "stopped", commands: [] });
  });

  it("the last run carries the commands the server carried out", async () => {
    const { runner, session } = setup();
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    await session.run();
    const commands = [{ type: "player", name: "message", args: { text: "hi" } }];
    runner.done(commands);
    expect(session.getSnapshot().lastRun?.commands).toEqual(commands);
  });

  it("a stop outweighs an error of the same run", async () => {
    const { runner, session } = setup();
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    await session.run();
    runner.handlers.onError!("Traceback…", details);
    runner.handlers.onStopped!();
    runner.done();
    expect(session.getSnapshot().lastRun).toEqual({ count: 1, outcome: "stopped", commands: [] });
  });

  it("a refused run leaves the console and the last run as they were", async () => {
    const reason = new Error("offline");
    const { runner, lines, session, onRefused } = setup({}, () => Promise.reject(reason));
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    await session.run();
    expect(onRefused).toHaveBeenCalledWith(reason);
    expect(runner.runs).toEqual([]);
    expect(lines).toEqual([]);
    expect(session.getSnapshot()).toMatchObject({ canRun: true, checking: false, lastRun: null });
  });

  it.each(["stop", "dispose"] as const)("%s while the player is checked: nothing runs", async (end) => {
    let inGame = (): void => {};
    const { runner, session } = setup({}, () => new Promise((resolve) => (inGame = resolve)));
    session.start(async () => "t");
    runner.ready();
    session.editorLoaded();
    const run = session.run();
    expect(session.getSnapshot()).toMatchObject({ canRun: false, checking: true });
    session[end]();
    inGame();
    await run;
    expect(runner.runs).toEqual([]);
  });

  it("dispose ends the runner", () => {
    const { runner, session } = setup();
    session.dispose();
    expect(runner.disposed).toBe(1);
  });
});
