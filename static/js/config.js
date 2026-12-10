// Versions and addresses shared by the page and the worker.
// CDN files are fetched in CORS mode: the page is cross-origin isolated (COEP require-corp).

export const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/"; // Python 3.14
export const MONACO_URL = "https://cdn.jsdelivr.net/npm/monaco-editor@0.58.0/min/";
// mc.zip, mcide.zip and mc-api.json are built by the server from pylib/ (app/modules/execution/assets)
export const MC_ZIP_URL = "/static/mc.zip";
// What mc offers, for the IDE's static hints (ide/mc-api.js)
export const MC_API_URL = "/static/mc-api.json";

// Blockly for McConstructor; package.json pins the same version for the tests (a test checks it).
export const BLOCKLY_VERSION = "13.5.0";
export const BLOCKLY_URL = `https://cdn.jsdelivr.net/npm/blockly@${BLOCKLY_VERSION}/`;

// Jedi's side of the IDE hints (pylib/mcide_hints.py), for the language worker.
export const HINTS_ZIP_URL = "/static/mcide.zip";
