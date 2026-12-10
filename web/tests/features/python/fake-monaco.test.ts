// The fake Monaco against the real modules of the core that will run on top of it.

import { waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import "../../core/ide/mc-api-fixture.ts";
import { watchMistakes } from "../../../src/core/ide/diagnostics.ts";
import { registerHints } from "../../../src/core/ide/hints.ts";
import { fakeLangClient, fakeMonaco } from "./fake-monaco.ts";

it("the real hints answer through the fake", async () => {
  const fake = fakeMonaco();
  const hints = registerHints(fake.asMonaco, { locale: "ru", sources: () => [] });

  expect((await fake.complete("mc.world.")).some((item) => item.label === "place")).toBe(true);

  hints.dispose();
  expect(await fake.complete("mc.world.")).toEqual([]);
});

it("the real watcher puts its markers through the fake", async () => {
  const fake = fakeMonaco();
  const { editor, Uri } = fake.asMonaco;
  const model = editor.createModel("pirnt(1)", "python", Uri.file("main.py"));
  const shown = editor.create(document.createElement("main"), { model });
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

  watchMistakes(fake.asMonaco, shown, { jedi, locale: "ru", delay: 1 });

  await waitFor(() =>
    expect(fake.markers("main.py").map((marker) => marker.message)).toEqual([
      "Имя «pirnt» нигде не задано: опечатка или переменная без значения? Может быть, «print»?",
    ]),
  );
});

it("models: one per name, typing fires the listeners", () => {
  const fake = fakeMonaco();
  const { editor, Uri } = fake.asMonaco;
  const model = editor.createModel("", "python", Uri.file("main.py"));
  expect(() => editor.createModel("", "python", Uri.file("main.py"))).toThrow(
    "A model already exists for /main.py",
  );
  const shown = editor.create(document.createElement("main"), { model });
  const ofModel = vi.fn();
  const ofEditor = vi.fn();
  model.onDidChangeContent(ofModel);
  shown.onDidChangeModelContent(ofEditor);

  fake.type("x = 1");

  expect(model.getValue()).toBe("x = 1");
  expect(ofModel).toHaveBeenCalledTimes(1);
  expect(ofEditor).toHaveBeenCalledTimes(1);
  expect(fake.liveModels()).toEqual(["main.py"]);

  model.dispose();

  expect(fake.liveModels()).toEqual([]);
  expect(() => editor.createModel("", "python", Uri.file("main.py"))).not.toThrow();
});

it("Ctrl+Enter runs the command bound to it", () => {
  const fake = fakeMonaco();
  const { editor, KeyMod, KeyCode } = fake.asMonaco;
  const shown = editor.create(document.createElement("main"), {});
  const handler = vi.fn();
  shown.addCommand(KeyMod.CtrlCmd | KeyCode.Enter, handler);

  fake.pressCtrlEnter();

  expect(handler).toHaveBeenCalledTimes(1);
});

it("a model closed while shown leaves the editor, like in the real one", () => {
  const fake = fakeMonaco();
  const { editor, Uri } = fake.asMonaco;
  const model = editor.createModel("", "python", Uri.file("main.py"));
  const shown = editor.create(document.createElement("main"), { model });
  const changed = vi.fn();
  shown.onDidChangeModel(changed);

  model.dispose();

  expect(shown.getModel()).toBeNull();
  expect(changed).toHaveBeenCalledTimes(1);
  expect(changed).toHaveBeenCalledWith({ oldModelUrl: { path: "/main.py" }, newModelUrl: null });
});

it("a disposed editor is quiet: closing its model fires nothing", () => {
  const fake = fakeMonaco();
  const { editor, Uri } = fake.asMonaco;
  const model = editor.createModel("", "python", Uri.file("main.py"));
  const shown = editor.create(document.createElement("main"), { model });
  const changed = vi.fn();
  shown.onDidChangeModel(changed);

  shown.dispose();
  model.dispose();

  expect(changed).not.toHaveBeenCalled();
});

it("the cursor starts on line 1 of the shown model; a line brought to the middle is remembered", () => {
  const fake = fakeMonaco();
  const { editor, Uri } = fake.asMonaco;
  const a = editor.createModel("", "python", Uri.file("a.py"));
  const b = editor.createModel("", "python", Uri.file("b.py"));
  const shown = editor.create(document.createElement("main"), { model: a });

  expect(fake.position()).toEqual({ lineNumber: 1, column: 1 });
  expect(fake.centeredLine()).toBeNull();

  shown.setPosition({ lineNumber: 3, column: 2 });
  shown.revealLineInCenter(3);

  expect(fake.position()).toEqual({ lineNumber: 3, column: 2 });
  expect(fake.centeredLine()).toBe(3);

  shown.setModel(b);

  expect(fake.position()).toEqual({ lineNumber: 1, column: 1 });
  expect(fake.centeredLine()).toBe(3);

  shown.setModel(null);

  expect(fake.position()).toBeNull();
});

it("the theme given to editor.create is the current one", () => {
  const fake = fakeMonaco();

  fake.asMonaco.editor.create(document.createElement("main"), { theme: "school" });

  expect(fake.themes.get("current")).toBe("school");
});
