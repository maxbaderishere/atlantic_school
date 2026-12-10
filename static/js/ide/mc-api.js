// What the student's mc module offers, for the IDE's hints: the manifest the server builds from
// pylib/atlantic_school when it starts (app/modules/execution/assets/mc_api.py), served at MC_API_URL. Nothing about mc is written
// here: a new function of mc shows in the hints once the server runs the new module.
// Texts in the student's language are in ide/mc-docs.js; the manifest's docstrings stand in for
// a name that has none yet.

import { MC_API_URL } from "../config.js";

/**
 * @typedef {object} McParam
 * @property {string} name
 * @property {string} type Annotation as written, with type aliases expanded.
 * @property {string | null} default Default value as written; null when the argument is required.
 * @property {string[] | null} options Values of a Literal type, such as "replace"; null otherwise.
 * @property {string} doc The docstring's text of the argument (English markdown); "" when none.
 */
/**
 * @typedef {object} McFunction
 * @property {string} name
 * @property {string} module Submodule, such as "world".
 * @property {McParam[]} params
 * @property {string} returns
 * @property {string} doc First paragraph of the docstring (English markdown); "" when none.
 */
/**
 * @typedef {object} McAttribute
 * @property {string} name
 * @property {string} type
 * @property {string} doc
 */
/**
 * @typedef {object} McClass
 * @property {string} name
 * @property {string} module
 * @property {string[]} bases
 * @property {McParam[]} params Arguments of the constructor (fields of a NamedTuple).
 * @property {McAttribute[]} attributes
 * @property {McFunction[]} methods Public methods.
 * @property {string} doc
 */
/**
 * @typedef {object} McModule
 * @property {string} name "mc" itself, then its submodules, such as "world".
 * @property {string} doc
 */
/**
 * @typedef {object} McApi
 * @property {McModule[]} modules
 * @property {McFunction[]} functions In the order of mc's __all__.
 * @property {McClass[]} classes
 */

/** @type {McApi} Before the manifest is loaded, or when it could not be: the hints know no mc. */
export const NO_MC_API = Object.freeze({ modules: [], functions: [], classes: [] });

/**
 * Loads the manifest.
 * @param {(url: string) => Promise<Response>} [fetchImpl]
 * @returns {Promise<McApi>}
 */
export async function loadMcApi(fetchImpl = (url) => fetch(url)) {
  const response = await fetchImpl(MC_API_URL);
  if (!response.ok) {
    throw new Error(`Could not load ${MC_API_URL}: HTTP ${response.status}`);
  }
  return response.json();
}
