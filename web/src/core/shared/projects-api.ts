// The /api/projects endpoints: saved programs of the signed-in user.
// A project's `data` is an envelope { format, version, ... } that only the page reads: the server
// checks the envelope and the size. See app/modules/projects/router.py.

import { createApiClient } from "../../api/client.ts";
import type { FetchWithAuth } from "../../api/client.ts";
import type { components } from "../../api/schema.ts";
import type { ErrorCode } from "../../api/types.ts";

type Schemas = components["schemas"];

/**
 * A saved project without its data. revision: one more after each change; new data is sent with the
 * revision it was made from, and the server refuses it with 409 "project_changed" when the project
 * changed since.
 */
export type ProjectSummary = Schemas["ProjectSummary"];
export type ProjectLanguage = ProjectSummary["language"];
export type SavedProject = Schemas["Project"];

/** Changes to a project; `revision` is needed with `data`. */
export interface ProjectChanges {
  name?: string;
  data?: object;
  revision?: number;
}

/** A request about projects or the gallery failed. */
export class ProjectsApiError extends Error {
  status: number;
  code: ErrorCode | "network" | null;

  /**
   * @param status HTTP status, 0 when the server could not be reached.
   * @param code `data.code` of the answer, such as "name_taken".
   * @param message
   */
  constructor(status: number, code: ErrorCode | "network" | null, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** What openapi-fetch gives back for a request. */
interface Answer<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * The data of a successful answer; null on 204.
 * @throws {ProjectsApiError} The answer is not a success.
 */
export async function unwrap<T>(request: Promise<Answer<unknown>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok) {
    const answer = error as Partial<Schemas["ErrorResult"]> | null | undefined;
    throw new ProjectsApiError(
      response.status,
      answer?.data?.code ?? null,
      answer?.error ?? `HTTP ${response.status}`,
    );
  }
  return (response.status === 204 ? null : data) as T;
}

/**
 * The typed client whose lost connection is a ProjectsApiError with the code "network".
 * @param fetchWithAuth fetch that adds the access token (auth.ts authorizedFetch).
 */
export function createProjectsClient(fetchWithAuth: FetchWithAuth) {
  return createApiClient(async (url, init) => {
    try {
      return await fetchWithAuth(url, init);
    } catch (err) {
      const message = (err as { message?: string } | null | undefined)?.message ?? String(err);
      throw new ProjectsApiError(0, "network", message);
    }
  });
}

/**
 * @param fetchWithAuth fetch that adds the access token (auth.ts authorizedFetch).
 */
export function createProjectsApi(fetchWithAuth: FetchWithAuth) {
  const client = createProjectsClient(fetchWithAuth);
  const at = (id: number) => ({ params: { path: { project_id: id } } });

  return {
    /** The latest changed first. */
    list: (language: ProjectLanguage) =>
      unwrap<ProjectSummary[]>(client.GET("/api/projects", { params: { query: { language } } })),
    get: (id: number) => unwrap<SavedProject>(client.GET("/api/projects/{project_id}", at(id))),
    create: (name: string, data: object) =>
      unwrap<SavedProject>(
        client.POST("/api/projects", { body: { name, data } as Schemas["ProjectCreate"] }),
      ),
    /** `revision` is needed with `data`. */
    update: (id: number, changes: ProjectChanges) =>
      unwrap<SavedProject>(
        client.PATCH("/api/projects/{project_id}", {
          ...at(id),
          body: changes as Schemas["ProjectUpdate"],
        }),
      ),
    remove: (id: number) => unwrap<null>(client.DELETE("/api/projects/{project_id}", at(id))),
  };
}

export type ProjectsApi = ReturnType<typeof createProjectsApi>;
