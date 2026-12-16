// The reference of the mc module for the IDE's "Documentation" panel: what each submodule offers,
// in the student's language. Built from the manifest (mc-api.js) and the texts of mc-docs.js, like
// the hints: nothing about mc is written here, a new public function shows up by itself.
// No DOM here: ide/docs-panel.js draws it.

import { MC_DOCS, MC_MODULE_DOCS } from "./mc-docs.js";

/** @typedef {import("../shared/locale.js").Locale} Locale */
/** @typedef {import("./mc-api.js").McApi} McApi */
/** @typedef {import("./mc-api.js").McParam} McParam */

/**
 * @typedef {object} RefMember
 * @property {string} name
 * @property {string | null} signature How a method is called, such as `entity.teleport(x, y, z)`; null for a field.
 * @property {string} text
 */
/**
 * @typedef {object} RefEntry
 * @property {string} name
 * @property {"function" | "class"} kind
 * @property {string | null} signature How a function is called, such as `mc.world.place(x, y, z, block)`;
 *   null for a class.
 * @property {string} summary
 * @property {{ name: string, text: string }[]} params Arguments of a function, with their texts.
 * @property {RefMember[]} members Fields and public methods of a class.
 */
/**
 * @typedef {object} RefSection
 * @property {string} module Submodule, such as "world".
 * @property {string} title As the student writes it: "mc.world".
 * @property {string} summary
 * @property {RefEntry[]} entries Functions first, in mc's order, then classes.
 */

const PACKAGE = "mc";

/**
 * The reference of mc, one section per submodule. Submodules with functions come first (the most
 * functions first), then those with only classes, such as the errors. Service modules are left out.
 * @param {McApi} api
 * @param {Locale} locale
 * @returns {RefSection[]}
 */
export function mcReference(api, locale) {
  const docs = MC_DOCS[locale];
  const service = new Set(api.modules.filter((module) => module.service).map((module) => module.name));
  const modules = [...new Set([...api.functions, ...api.classes].map((item) => item.module))].filter(
    (module) => !service.has(module),
  );
  const functionCount = (module) => api.functions.filter((fn) => fn.module === module).length;
  modules.sort((a, b) => functionCount(b) - functionCount(a) || a.localeCompare(b));
  const moduleDocs = new Map(api.modules.map((module) => [module.name, module.doc]));

  return modules.map((module) => ({
    module,
    title: `${PACKAGE}.${module}`,
    summary: MC_MODULE_DOCS[locale][module] ?? moduleDocs.get(module) ?? "",
    entries: [
      ...api.functions.filter((fn) => fn.module === module).map((fn) => ({
        name: fn.name,
        kind: /** @type {const} */ ("function"),
        signature: callLabel(`${PACKAGE}.${module}.${fn.name}`, fn.params, fn.returns),
        summary: docs[fn.name]?.summary ?? fn.doc,
        params: fn.params.map((param) => ({ name: param.name, text: docs[fn.name]?.params?.[param.name] ?? param.doc })),
        members: [],
      })),
      ...api.classes.filter((cls) => cls.module === module).map((cls) => {
        const memberText = (member) => docs[cls.name]?.members?.[member.name] ?? member.doc;
        const object = cls.name.toLowerCase();
        return {
          name: cls.name,
          kind: /** @type {const} */ ("class"),
          signature: null,
          summary: docs[cls.name]?.summary ?? cls.doc,
          params: [],
          members: [
            ...cls.attributes.map((attr) => ({ name: attr.name, signature: null, text: memberText(attr) })),
            ...cls.methods.map((method) => ({
              name: method.name,
              signature: callLabel(`${object}.${method.name}`, method.params, method.returns),
              text: memberText(method),
            })),
          ],
        };
      }),
    ],
  }));
}

/**
 * @param {string} callee
 * @param {McParam[]} params
 * @param {string} returns
 * @returns {string} Such as `mc.world.get_block(x, y, z) -> str`.
 */
function callLabel(callee, params, returns) {
  const args = params.map((param) => (param.default === null ? param.name : `${param.name}=${param.default}`));
  const tail = returns && returns !== "None" ? ` -> ${returns}` : "";
  return `${callee}(${args.join(", ")})${tail}`;
}
