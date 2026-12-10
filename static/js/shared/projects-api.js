// The /api/projects endpoints: saved programs of the signed-in user.
// A project's `data` is an envelope { format, version, ... } that only the page reads: the server
// checks the envelope and the size. See app/modules/projects/router.py.

/** @typedef {"python" | "mcconstructor"} ProjectLanguage */

/**
 * @typedef {object} ProjectSummary
 * @property {number} id
 * @property {string} name
 * @property {ProjectLanguage} language
 * @property {string} created_at ISO time.
 * @property {string} updated_at ISO time.
 * @property {number} revision One more after each change; new data is sent with the revision it
 *   was made from, and the server refuses it with 409 "project_changed" when the project changed since.
 */

/** @typedef {ProjectSummary & { data: object }} SavedProject */

/** A request about projects failed. */
export class ProjectsApiError extends Error {
  /**
   * @param {number} status HTTP status, 0 when the server could not be reached.
   * @param {string | null} code `data.code` of the answer, such as "name_taken".
   * @param {string} message
   */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * @param {(url: string, init?: RequestInit) => Promise<Response>} fetchWithAuth
 *   fetch that adds the access token (auth.js authorizedFetch).
 */
export function createProjectsApi(fetchWithAuth) {
  /**
   * @param {string} method
   * @param {string} url
   * @param {object} [body]
   * @returns {Promise<any>}
   */
  async function call(method, url, body) {
    let response;
    try {
      response = await fetchWithAuth(url, body === undefined
        ? { method }
        : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch (err) {
      throw new ProjectsApiError(0, "network", err?.message ?? String(err));
    }
    if (!response.ok) {
      const answer = await response.json().catch(() => null);
      throw new ProjectsApiError(response.status, answer?.data?.code ?? null, answer?.error ?? `HTTP ${response.status}`);
    }
    return response.status === 204 ? null : response.json();
  }

  return {
    /** @type {(language: ProjectLanguage) => Promise<ProjectSummary[]>} The latest changed first. */
    list: (language) => call("GET", `/api/projects?language=${encodeURIComponent(language)}`),
    /** @type {(id: number) => Promise<SavedProject>} */
    get: (id) => call("GET", `/api/projects/${id}`),
    /** @type {(name: string, data: object) => Promise<SavedProject>} */
    create: (name, data) => call("POST", "/api/projects", { name, data }),
    /** @type {(id: number, changes: { name?: string, data?: object, revision?: number }) => Promise<SavedProject>}
     *  `revision` is needed with `data`. */
    update: (id, changes) => call("PATCH", `/api/projects/${id}`, changes),
    /** @type {(id: number) => Promise<null>} */
    remove: (id) => call("DELETE", `/api/projects/${id}`),
  };
}

/** @typedef {ReturnType<typeof createProjectsApi>} ProjectsApi */
