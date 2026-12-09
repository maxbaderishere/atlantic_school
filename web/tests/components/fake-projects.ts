// Fakes for the tests of the project components: an editor, the server's projects and storage.
import {
  createProjectSession,
  type ProjectAdapter,
  type ProjectSession,
} from "../../src/core/shared/project-session.ts";
import type { ProjectSummary, ProjectsApi } from "../../src/core/shared/projects-api.ts";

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
export function fakeEditor(text = "start") {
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
export function fakeApi() {
  const projects = new Map<number, Project>();
  let nextId = 1;
  const calls: [kind: string, key: number | string, changes?: Changes][] = [];
  const fake = {
    projects,
    calls,
    fail: null as Error | null,
    api: undefined as unknown as ProjectsApi,
    async list(language?: string): Promise<ProjectSummary[]> {
      return [...projects.values()].map(({ id, name, revision }) => ({
        id,
        name,
        language: (language ?? "python") as ProjectSummary["language"],
        revision,
        created_at: "2026-12-01T10:00:00Z",
        updated_at: "2026-12-01T10:00:00Z",
      }));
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
      if (fake.fail) {
        throw fake.fail;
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
  fake.api = fake as unknown as ProjectsApi;
  return fake;
}

export function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
  };
}

/** A project session on the fakes. */
export function fakeSession(options?: {
  api?: ReturnType<typeof fakeApi>;
  editor?: ReturnType<typeof fakeEditor>;
}): {
  session: ProjectSession;
  api: ReturnType<typeof fakeApi>;
  editor: ReturnType<typeof fakeEditor>;
} {
  const api = options?.api ?? fakeApi();
  const editor = options?.editor ?? fakeEditor();
  const session = createProjectSession({
    adapter: editor.adapter,
    api: api.api,
    userId: "user-1",
    storage: memoryStorage(),
  });
  return { session, api, editor };
}
