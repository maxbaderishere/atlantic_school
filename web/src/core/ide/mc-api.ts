// What the student's mc module offers, for the IDE's hints: the manifest the server builds from
// pylib/atlantic_school when it starts (app/modules/execution/assets/mc_api.py), served at MC_API_URL. Nothing about mc is written
// here: a new function of mc shows in the hints once the server runs the new module.
// Texts in the student's language are in ide/mc-docs.ts; the manifest's docstrings stand in for
// a name that has none yet.

import { MC_API_URL } from "../config.ts";

export interface McParam {
  name: string;
  /** Annotation as written, with type aliases expanded. */
  type: string;
  /** Default value as written; null when the argument is required. */
  default: string | null;
  /** Values of a Literal type, such as "replace"; null otherwise. */
  options: string[] | null;
  /** The docstring's text of the argument (English markdown); "" when none. */
  doc: string;
}

export interface McFunction {
  name: string;
  /** Submodule, such as "world". */
  module: string;
  params: McParam[];
  returns: string;
  /** First paragraph of the docstring (English markdown); "" when none. */
  doc: string;
}

export interface McAttribute {
  name: string;
  type: string;
  doc: string;
}

export interface McClass {
  name: string;
  module: string;
  bases: string[];
  /** Arguments of the constructor (fields of a NamedTuple). */
  params: McParam[];
  attributes: McAttribute[];
  /** Public methods. */
  methods: McFunction[];
  doc: string;
}

export interface McModule {
  /** "mc" itself, then its submodules, such as "world". */
  name: string;
  doc: string;
  /** A module the student never calls, such as "models": the documentation leaves it out. */
  service?: boolean;
}

export interface McApi {
  modules: McModule[];
  /** In the order of mc's __all__. */
  functions: McFunction[];
  classes: McClass[];
}

/** Before the manifest is loaded, or when it could not be: the hints know no mc. */
export const NO_MC_API: McApi = Object.freeze({ modules: [], functions: [], classes: [] });

/** Loads the manifest. */
export async function loadMcApi(
  fetchImpl: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<McApi> {
  const response = await fetchImpl(MC_API_URL);
  if (!response.ok) {
    throw new Error(`Could not load ${MC_API_URL}: HTTP ${response.status}`);
  }
  return (await response.json()) as McApi;
}
