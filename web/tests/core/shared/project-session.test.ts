// The open project of a page: when the work counts as changed, saving (by hand and by itself),
// opening, a new project, deleting, and the reload of a language switch.

import assert from "node:assert/strict";
import { onTestFinished, test, vi } from "vitest";

import {
  NeedsNameError,
  createProjectSession,
  type ProjectAdapter,
  type ProjectState,
} from "../../../src/core/shared/project-session.ts";
import type { ProjectsApi } from "../../../src/core/shared/projects-api.ts";

interface Data {
  format: string;
  version?: number;
  files: Record<string, string>;
}

interface Project {
  id: number;
  name: string;
  data: Data;
  revision: number;
}

interface Changes {
  name?: string;
  data?: Data;
  revision?: number;
}

/** An editor holding one text. */
function fakeEditor(text = "start") {
  const listeners: (() => void)[] = [];
  const editor = {
    text,
    adapter: undefined as unknown as ProjectAdapter,
    /** The student types. */
    type(value: string) {
      editor.text = value;
      listeners.forEach((listener) => listener());
    },
  };
  editor.adapter = {
    language: "python",
    save: () => ({ format: "python", version: 1, files: { "main.py": editor.text } }),
    open(data) {
      if (!(data as Data).files) {
        throw new Error("unreadable");
      }
      editor.text = (data as Data).files["main.py"]!;
    },
    reset() {
      editor.text = "start";
    },
    onChange: (listener) => {
      listeners.push(listener);
      return () => {
        listeners.splice(listeners.indexOf(listener), 1);
      };
    },
  };
  return editor;
}

/** The server's projects in memory, with every call recorded. */
function fakeApi() {
  const projects = new Map<number, Project>();
  let nextId = 1;
  const calls: [kind: string, key: number | string, changes?: Changes][] = [];
  return {
    projects,
    calls,
    fail: null as Error | null,
    async list() {
      return [...projects.values()].map(({ id, name }) => ({ id, name }));
    },
    async get(id: number) {
      calls.push(["get", id]);
      if (!projects.has(id)) {
        throw Object.assign(new Error("not found"), { status: 404, code: "project_not_found" });
      }
      return structuredClone(projects.get(id));
    },
    async create(name: string, data: Data) {
      calls.push(["create", name]);
      const project = { id: nextId++, name, data, revision: 1 };
      projects.set(project.id, project);
      return structuredClone(project);
    },
    async update(id: number, changes: Changes) {
      calls.push(["update", id, changes]);
      if (this.fail) {
        throw this.fail;
      }
      const project = projects.get(id)!;
      if (changes.data && changes.revision !== project.revision) {
        throw Object.assign(new Error("changed"), { status: 409, code: "project_changed" });
      }
      const { revision: _, ...rest } = changes;
      Object.assign(project, rest, { revision: project.revision + 1 });
      return structuredClone(project);
    },
    async remove(id: number) {
      calls.push(["remove", id]);
      projects.delete(id);
      return null;
    },
  };
}

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
  };
}

/** A timer that runs only when told to. */
function manualTimer() {
  const pending = new Map<unknown, () => void>();
  let next = 1;
  return {
    pending,
    set: (fn: () => void) => {
      pending.set(next, fn);
      return next++;
    },
    clear: (id: unknown) => void pending.delete(id),
    runAll() {
      const fns = [...pending.values()];
      pending.clear();
      fns.forEach((fn) => fn());
    },
  };
}

function setup({ storage = memoryStorage(), api = fakeApi(), editor = fakeEditor() } = {}) {
  const timer = manualTimer();
  const states: ProjectState[] = [];
  const session = createProjectSession({
    adapter: editor.adapter,
    api: api as unknown as ProjectsApi,
    userId: "7",
    storage,
    timer,
    onState: (state) => states.push(state),
  });
  return { session, api, editor, storage, timer, states };
}

const flushPromises = () => new Promise((resolve) => setImmediate(resolve));

test("new work asks for a name, then is saved under it and remembered", async () => {
  const { session, api, editor, storage } = setup();
  await session.start();
  assert.equal(session.state().status, "saved");
  assert.equal(session.hasUnsavedWork(), false);

  editor.type("print(1)");
  assert.equal(session.state().status, "changed");
  await assert.rejects(session.save(), NeedsNameError);

  await session.saveAs("Дом");
  assert.deepEqual(session.state().project, { id: 1, name: "Дом" });
  assert.equal(session.state().status, "saved");
  assert.equal(api.projects.get(1)!.data.files["main.py"], "print(1)");
  assert.equal(storage.items.get("mcide:project:python:7"), "1");
});

test("a named project saves by itself after a change, once", async () => {
  const { session, api, editor, timer } = setup();
  await session.start();
  await session.saveAs("Дом");

  editor.type("a");
  editor.type("ab");
  assert.equal(timer.pending.size, 1);
  timer.runAll();
  await flushPromises();

  assert.deepEqual(
    api.calls.filter(([kind]) => kind === "update"),
    [["update", 1, { data: { format: "python", version: 1, files: { "main.py": "ab" } }, revision: 1 }]],
  );
  assert.equal(session.state().status, "saved");
});

test("each save and rename sends the revision the last one returned", async () => {
  const { session, api, editor } = setup();
  await session.start();
  await session.saveAs("Дом");

  editor.type("a");
  await session.save();
  await session.rename(1, "Замок");
  editor.type("ab");
  await session.save();

  const revisions = api.calls
    .filter(([kind, , changes]) => kind === "update" && changes!.data)
    .map(([, , changes]) => changes!.revision);
  assert.deepEqual(revisions, [1, 3]);
  assert.equal(session.state().status, "saved");
  assert.equal(api.projects.get(1)!.revision, 4);
});

test("a save after another tab saved fails with project_changed and keeps the work", async () => {
  const { session, api, editor } = setup();
  await session.start();
  await session.saveAs("Дом");
  api.projects.get(1)!.revision = 2; // another tab saved in between

  editor.type("mine");
  await assert.rejects(session.save());

  assert.equal(session.state().status, "error");
  assert.equal((session.state().error as Error & { code?: string }).code, "project_changed");
  assert.equal(editor.text, "mine");
  assert.equal(session.hasUnsavedWork(), true);
});

test("going back to the saved text is not a change", async () => {
  const { session, editor, api } = setup();
  await session.start();
  await session.saveAs("Дом");

  editor.type("other");
  editor.type("start");
  await session.save();

  assert.equal(session.state().status, "saved");
  assert.equal(
    api.calls.some(([kind]) => kind === "update"),
    false,
  );
});

test("a failed save keeps the change and says why", async () => {
  const { session, editor, api } = setup();
  await session.start();
  await session.saveAs("Дом");
  api.fail = Object.assign(new Error("offline"), { status: 0, code: "network" });

  editor.type("lost?");
  await assert.rejects(session.save());

  assert.equal(session.state().status, "error");
  assert.equal((session.state().error as Error & { code?: string }).code, "network");
  api.fail = null;
  await session.save();
  assert.equal(session.state().status, "saved");
  assert.equal(api.projects.get(1)!.data.files["main.py"], "lost?");
});

test("a reload opens the remembered project; a deleted one is forgotten", async () => {
  const storage = memoryStorage();
  const api = fakeApi();
  const first = setup({ storage, api });
  await first.session.start();
  first.editor.type("saved text");
  await first.session.saveAs("Дом");

  const again = setup({ storage, api });
  await again.session.start();
  assert.equal(again.editor.text, "saved text");
  assert.deepEqual(again.session.state().project, { id: 1, name: "Дом" });

  api.projects.clear();
  const gone = setup({ storage, api });
  await gone.session.start();
  assert.equal(gone.session.state().project, null);
  assert.equal(storage.items.has("mcide:project:python:7"), false);
});

test("opening another project saves the open one first", async () => {
  const { session, editor, api } = setup();
  await session.start();
  editor.type("one");
  await session.saveAs("Один");
  await session.newProject();
  assert.equal(editor.text, "start");
  editor.type("two");
  await session.saveAs("Два");
  editor.type("two, changed");

  await session.open(1);

  assert.equal(api.projects.get(2)!.data.files["main.py"], "two, changed");
  assert.equal(editor.text, "one");
  assert.deepEqual(session.state().project, { id: 1, name: "Один" });
});

test("a project that cannot be read leaves the work as it is", async () => {
  const { session, editor, api } = setup();
  await session.start();
  api.projects.set(5, { id: 5, name: "Сломанный", data: { format: "python" } } as Project);
  editor.type("mine");

  await assert.rejects(session.open(5));

  assert.equal(editor.text, "mine");
  assert.equal(session.state().project, null);
});

test("createFrom shows the given data and opens it as a new remembered project", async () => {
  const { session, editor, api, storage } = setup();
  await session.start();

  await session.createFrom("Урок", { format: "python", version: 1, files: { "main.py": "# lesson" } });

  assert.equal(editor.text, "# lesson");
  assert.deepEqual(session.state().project, { id: 1, name: "Урок" });
  assert.equal(api.projects.get(1)!.data.files["main.py"], "# lesson");
  assert.equal(storage.items.get("mcide:project:python:7"), "1");
  assert.equal(session.state().status, "saved");
});

test("createFrom without data starts a new program", async () => {
  const { session, editor, api } = setup();
  await session.start();
  editor.type("old");

  await session.createFrom("Урок", null);

  assert.equal(editor.text, "start");
  assert.equal(api.projects.get(1)!.data.files["main.py"], "start");
  assert.deepEqual(session.state().project, { id: 1, name: "Урок" });
});

test("createFrom saves the open named project first", async () => {
  const { session, editor, api } = setup();
  await session.start();
  await session.saveAs("Дом");
  editor.type("changed");

  await session.createFrom("Урок", null);

  assert.equal(api.projects.get(1)!.data.files["main.py"], "changed");
  assert.deepEqual(session.state().project, { id: 2, name: "Урок" });
  const kinds = api.calls.map(([kind]) => kind);
  assert.ok(kinds.indexOf("update") < kinds.lastIndexOf("create"));
});

test("createFrom that fails to create leaves new unnamed work and throws", async () => {
  const { session, api } = setup();
  await session.start();
  await session.saveAs("Дом");
  api.create = async () => {
    throw new Error("offline");
  };

  await assert.rejects(session.createFrom("Урок", null), /offline/);

  assert.equal(session.state().project, null);
});

/** An editor that, like Blockly, tells its listeners about open() and reset() a moment later. */
function lateEditor() {
  const editor = fakeEditor();
  const { open, reset } = editor.adapter;
  editor.adapter.open = (data) => {
    open(data);
    queueMicrotask(() => editor.type(editor.text));
  };
  editor.adapter.reset = () => {
    reset();
    queueMicrotask(() => editor.type(editor.text));
  };
  return editor;
}

/** createFrom whose api.create waits for release(); the autosave timer runs while it waits. */
async function createFromWhileWaiting(fail: boolean) {
  const api = fakeApi();
  const { session, timer } = setup({ api, editor: lateEditor() });
  await session.start();
  await session.saveAs("Дом");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const realCreate = api.create.bind(api);
  api.create = async (name: string, data: Data) => {
    await gate;
    if (fail) {
      throw new Error("offline");
    }
    return realCreate(name, data);
  };

  const creating = session.createFrom("Урок", {
    format: "python",
    version: 1,
    files: { "main.py": "# lesson" },
  });
  const outcome = creating.then(
    () => null,
    (err: Error) => err,
  );
  await flushPromises();
  timer.runAll();
  await flushPromises();
  release();
  const error = await outcome;
  await flushPromises();
  timer.runAll();
  await flushPromises();
  return { session, api, error };
}

test("createFrom does not save the starter into the previous project while creating", async () => {
  const { session, api, error } = await createFromWhileWaiting(false);

  assert.equal(error, null);
  assert.deepEqual(
    api.calls.filter(([kind]) => kind === "update"),
    [],
  );
  assert.deepEqual(session.state().project, { id: 2, name: "Урок" });
});

test("createFrom that fails to create does not save the starter into the previous project", async () => {
  const { api, error } = await createFromWhileWaiting(true);

  assert.match(String(error), /offline/);
  assert.deepEqual(
    api.calls.filter(([kind]) => kind === "update"),
    [],
  );
});

test("a change after createFrom is saved into the new project", async () => {
  const api = fakeApi();
  const editor = lateEditor();
  const { session, timer } = setup({ api, editor });
  await session.start();
  await session.saveAs("Дом");
  await session.createFrom("Урок", null);
  await flushPromises();
  timer.runAll();
  await flushPromises();

  editor.type("mine");
  timer.runAll();
  await flushPromises();

  assert.equal(api.projects.get(2)!.data.files["main.py"], "mine");
  assert.equal(api.projects.get(1)!.data.files["main.py"], "start");
});

/**
 * createFrom paused inside api.create: "Home" holds the student's saved work, project 2 ("Other")
 * exists to be opened. Nothing is released and no timer runs until the test says so.
 */
async function pausedCreateFrom(fail: boolean) {
  const api = fakeApi();
  const editor = lateEditor();
  const { session, timer } = setup({ api, editor });
  await session.start();
  editor.type("home work");
  await session.saveAs("Home");
  await api.create("Other", { format: "python", version: 1, files: { "main.py": "other" } });
  api.calls.length = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const realCreate = api.create.bind(api);
  api.create = async (name: string, data: Data) => {
    await gate;
    if (fail) {
      throw new Error("offline");
    }
    return realCreate(name, data);
  };
  const outcome = session
    .createFrom("Lesson", { format: "python", version: 1, files: { "main.py": "# starter" } })
    .then(
      () => null,
      (err: Error) => err,
    );
  await flushPromises();
  /** Lets createFrom finish and everything waiting for it. */
  const finish = async () => {
    release();
    const error = await outcome;
    await flushPromises();
    return error;
  };
  const updatesOf = (id: number) => api.calls.filter(([kind, key]) => kind === "update" && key === id);
  return { session, api, editor, timer, finish, updatesOf };
}

test("save() during createFrom does not write the starter into the previous project", async () => {
  const { session, finish, updatesOf } = await pausedCreateFrom(false);

  const saving = session.save().catch(() => {});
  await flushPromises();
  await finish();
  await saving;

  assert.deepEqual(updatesOf(1), []);
});

test("save() during a failing createFrom does not write the starter into the previous project", async () => {
  const { session, finish, updatesOf } = await pausedCreateFrom(true);

  const saving = session.save().catch(() => {});
  await flushPromises();
  await finish();
  await saving;

  assert.deepEqual(updatesOf(1), []);
});

test("open() during createFrom does not write the starter into the previous project", async () => {
  const { session, finish, updatesOf } = await pausedCreateFrom(false);

  const opening = session.open(2).catch(() => {});
  await flushPromises();
  await finish();
  await opening;

  assert.deepEqual(updatesOf(1), []);
});

test("a change made while createFrom creates the project is saved into the new project", async () => {
  const { session, editor, timer, api, finish, updatesOf } = await pausedCreateFrom(false);

  editor.type("# starter + student edit");
  await finish();

  assert.equal(session.state().status, "changed");
  assert.equal(session.hasUnsavedWork(), true);
  timer.runAll();
  await flushPromises();
  assert.equal(updatesOf(3).length, 1);
  assert.equal(api.projects.get(3)!.data.files["main.py"], "# starter + student edit");
  assert.equal(api.projects.get(1)!.data.files["main.py"], "home work");
});

test("a change made while createFrom fails to create counts as unsaved work", async () => {
  const { session, editor, finish } = await pausedCreateFrom(true);

  editor.type("# starter + student edit");
  const error = await finish();

  assert.match(String(error), /offline/);
  assert.equal(session.hasUnsavedWork(), true);
});

test("hasUnsavedWork() is false while createFrom waits and nothing was edited", async () => {
  const { session, finish } = await pausedCreateFrom(false);

  assert.equal(session.hasUnsavedWork(), false);
  await finish();
});

test("createFrom with unreadable data throws and keeps the project", async () => {
  const { session, editor } = setup();
  await session.start();
  await session.saveAs("Дом");
  editor.type("mine");

  await assert.rejects(session.createFrom("Урок", { format: "python" }));

  assert.equal(editor.text, "mine");
  assert.deepEqual(session.state().project, { id: 1, name: "Дом" });
});

// Before the fix this one did not fail but hung the whole run (idle() waited for ever on the
// rejected createFrom without giving timers a turn), so it came with the fix, not before it.
test("after createFrom with unreadable data, saves still go into the open project", async () => {
  const { session, editor, api } = setup();
  await session.start();
  await session.saveAs("Дом");
  await assert.rejects(session.createFrom("Урок", { format: "python" }));

  editor.type("after the lesson failed to open");
  await session.save();
  await session.createFrom("Урок", null);

  assert.equal(api.projects.get(1)!.data.files["main.py"], "after the lesson failed to open");
  assert.deepEqual(session.state().project, { id: 2, name: "Урок" });
});

test("two createFrom calls in a row run one after the other", async () => {
  const { session, api } = setup();
  await session.start();
  const starter = (text: string) => ({ format: "python", version: 1, files: { "main.py": text } });
  // The server answers create() only when the test says so, as a slow network would.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const realCreate = api.create.bind(api);
  const asked: string[] = [];
  api.create = async (name: string, data: Data) => {
    asked.push(name);
    await gate;
    return realCreate(name, data);
  };

  const first = session.createFrom("Lesson 1", starter("# one"));
  const second = session.createFrom("Lesson 2", starter("# two"));
  await flushPromises();
  assert.deepEqual(asked, ["Lesson 1"]); // the second waits for the first to be created
  release();
  await Promise.all([first, second]);

  assert.equal(api.projects.get(1)!.data.files["main.py"], "# one");
  assert.equal(api.projects.get(2)!.data.files["main.py"], "# two");
  assert.deepEqual(session.state().project, { id: 2, name: "Lesson 2" });
  assert.deepEqual(
    api.calls.filter(([kind]) => kind === "create").map(([, name]) => name),
    ["Lesson 1", "Lesson 2"],
  );
});

test("deleting the open project keeps the work as unsaved", async () => {
  const { session, editor } = setup();
  await session.start();
  editor.type("keep me");
  await session.saveAs("Дом");

  await session.remove(1);

  assert.equal(session.state().project, null);
  assert.equal(editor.text, "keep me");
  assert.equal(session.hasUnsavedWork(), true);
});

test("renaming the open project renames it in the state", async () => {
  const { session } = setup();
  await session.start();
  await session.saveAs("Дом");

  await session.rename(1, "Замок");

  assert.deepEqual(session.state().project, { id: 1, name: "Замок" });
});

test("before a language switch the project is saved and leaving is allowed", async () => {
  const { session, editor, api } = setup();
  await session.start();
  await session.saveAs("Дом");
  editor.type("before reload");

  await session.beforeReload();

  assert.equal(api.projects.get(1)!.data.files["main.py"], "before reload");
  assert.equal(session.hasUnsavedWork(), false);
});

test("when that save fails, the project is not reopened over the draft", async () => {
  const { session, editor, api, storage } = setup();
  await session.start();
  await session.saveAs("Дом");
  api.fail = new Error("offline");
  editor.type("only in the draft");

  await session.beforeReload();

  assert.equal(storage.items.has("mcide:project:python:7"), false);
});

test("the default timer saves by itself, called the way a browser allows", async () => {
  const real = setTimeout;
  vi.stubGlobal("setTimeout", function (this: unknown, fn: () => void, ms?: number) {
    if (this !== undefined && this !== globalThis) {
      throw new TypeError("Illegal invocation");
    }
    return real(fn, ms);
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const api = fakeApi();
  const editor = fakeEditor();
  const session = createProjectSession({
    adapter: editor.adapter,
    api: api as unknown as ProjectsApi,
    userId: "7",
    storage: memoryStorage(),
    autosaveDelay: 10,
  });
  await session.start();
  await session.saveAs("Дом");

  editor.type("new");
  await new Promise((resolve) => real(resolve, 50));

  assert.ok(api.calls.some(([kind, id]) => kind === "update" && id === 1));
  assert.equal(session.state().status, "saved");
});

test("after dispose the editor's changes are not heard", async () => {
  const { session, editor, timer, states } = setup();
  await session.start();
  await session.saveAs("Дом");
  const heard = states.length;

  session.dispose();
  editor.type("x");

  assert.equal(states.length, heard);
  assert.equal(timer.pending.size, 0);
});

test("a save that ends after dispose reports nothing", async () => {
  const api = fakeApi();
  const realUpdate = api.update.bind(api);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.update = async (id: number, changes: Changes) => {
    const saved = await realUpdate(id, changes);
    await gate;
    return saved;
  };
  const { session, editor, states } = setup({ api });
  await session.start();
  await session.saveAs("Дом");

  editor.type("x");
  const saving = session.save();
  await flushPromises();
  const heard = states.length;

  session.dispose();
  release();
  await saving;
  await flushPromises();

  assert.equal(states.length, heard);
});

test("a blocked localStorage does not break the session", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("blocked", "SecurityError");
    },
  });
  onTestFinished(() => {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  });
  const editor = fakeEditor();
  const session = createProjectSession({
    adapter: editor.adapter,
    api: fakeApi() as unknown as ProjectsApi,
    userId: "7",
    timer: manualTimer(),
  });
  await session.start();
  editor.type("print(1)");
  await session.saveAs("Дом");
  assert.equal(session.state().project?.name, "Дом");
});

test.fails("opening a project while a lesson project is being made keeps them apart", async () => {
  const api = fakeApi();
  const { session, editor, timer } = setup({ api });
  await session.start();
  api.projects.set(7, {
    id: 7,
    name: "Mine",
    data: { format: "python", version: 1, files: { "main.py": "mine" } },
    revision: 1,
  });
  // The lesson's project is created only when the test says so, as a slow network would.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const realCreate = api.create.bind(api);
  api.create = async (name: string, data: Data) => {
    await gate;
    return realCreate(name, data);
  };

  const opening = session.open(7);
  const creating = session.createFrom("Lesson", {
    format: "python",
    version: 1,
    files: { "main.py": "# starter" },
  });
  await flushPromises();
  release();
  await Promise.all([opening, creating]);
  await flushPromises();

  // Either project 7 with its own text, or the lesson project with its starter program.
  const shown = session.state().project?.id === 7 ? "mine" : "# starter";
  assert.equal(editor.text, shown);

  api.calls.length = 0;
  editor.type("typed after opening");
  timer.runAll();
  await flushPromises();
  assert.deepEqual(
    api.calls.filter(([kind]) => kind === "update").map(([, id]) => id),
    [session.state().project?.id],
  );
});
