// Loads Blockly from the CDN: the core, Blockly's own blocks, the Python generator and the texts
// of one language. Classic scripts in order, each defining globals the next one uses
// (`Blockly`, then `python`), as Blockly's UMD builds expect.
//
// Under COEP require-corp the scripts are fetched in CORS mode (crossorigin="anonymous");
// jsDelivr answers with CORS and CORP headers, as for Monaco and Pyodide.

import { BLOCKLY_URL } from "../config.js";

const CORE_SCRIPTS = ["blockly_compressed.js", "blocks_compressed.js", "python_compressed.js"];

/**
 * @param {import("../shared/locale.js").Locale} locale Blockly's texts to load ("ru", "pt-br").
 * @returns {Promise<import("./registry.js").BlocklyKit>}
 */
export async function loadBlockly(locale) {
  for (const file of [...CORE_SCRIPTS, `msg/${locale}.js`]) {
    await loadScript(`${BLOCKLY_URL}${file}`);
  }
  return {
    Blockly: globalThis.Blockly,
    generator: globalThis.python.pythonGenerator,
    Order: globalThis.python.Order,
  };
}

/**
 * @param {string} src
 * @returns {Promise<void>} Rejects when the script cannot be loaded.
 */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(script);
  });
}
