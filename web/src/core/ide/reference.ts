// The reference of the mc module for the IDE's "Documentation" panel: what each submodule offers,
// in the student's language. Built from the manifest (mc-api.ts) and the texts of mc-docs.ts, like
// the hints: nothing about mc is written here, a new public function shows up by itself.
// No DOM here: features/python/DocsPanel.tsx draws it.

import type { Locale } from "../shared/locale.ts";
import type { McApi, McParam } from "./mc-api.ts";
import { MC_DOCS, MC_MODULE_DOCS } from "./mc-docs.ts";

export interface RefMember {
  name: string;
  /** How a method is called, such as `entity.teleport(x, y, z)`; null for a field. */
  signature: string | null;
  text: string;
}

export interface RefEntry {
  name: string;
  kind: "function" | "class";
  /** How a function is called, such as `mc.world.place(x, y, z, block)`; null for a class. */
  signature: string | null;
  summary: string;
  /** Arguments of a function, with their texts. */
  params: { name: string; text: string }[];
  /** Fields and public methods of a class. */
  members: RefMember[];
}

export interface RefSection {
  /** Submodule, such as "world". */
  module: string;
  /** As the student writes it: "mc.world". */
  title: string;
  summary: string;
  /** Functions first, in mc's order, then classes. */
  entries: RefEntry[];
}

const PACKAGE = "mc";

/**
 * The reference of mc, one section per submodule. Submodules with functions come first (the most
 * functions first), then those with only classes, such as the errors. Service modules are left out.
 */
export function mcReference(api: McApi, locale: Locale): RefSection[] {
  const docs = MC_DOCS[locale];
  const service = new Set(api.modules.filter((module) => module.service).map((module) => module.name));
  const modules = [...new Set([...api.functions, ...api.classes].map((item) => item.module))].filter(
    (module) => !service.has(module),
  );
  const functionCount = (module: string): number => api.functions.filter((fn) => fn.module === module).length;
  modules.sort((a, b) => functionCount(b) - functionCount(a) || a.localeCompare(b));
  const moduleDocs = new Map(api.modules.map((module) => [module.name, module.doc]));

  return modules.map((module) => ({
    module,
    title: `${PACKAGE}.${module}`,
    summary: MC_MODULE_DOCS[locale][module] ?? moduleDocs.get(module) ?? "",
    entries: [
      ...api.functions
        .filter((fn) => fn.module === module)
        .map((fn): RefEntry => ({
          name: fn.name,
          kind: "function",
          signature: callLabel(`${PACKAGE}.${module}.${fn.name}`, fn.params, fn.returns),
          summary: docs[fn.name]?.summary ?? fn.doc,
          params: fn.params.map((param) => ({
            name: param.name,
            text: docs[fn.name]?.params?.[param.name] ?? param.doc,
          })),
          members: [],
        })),
      ...api.classes
        .filter((cls) => cls.module === module)
        .map((cls): RefEntry => {
          const memberText = (member: { name: string; doc: string }): string =>
            docs[cls.name]?.members?.[member.name] ?? member.doc;
          const object = cls.name.toLowerCase();
          return {
            name: cls.name,
            kind: "class",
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

/** Such as `mc.world.get_block(x, y, z) -> str`. */
function callLabel(callee: string, params: McParam[], returns: string): string {
  const args = params.map((param) =>
    param.default === null ? param.name : `${param.name}=${param.default}`,
  );
  const tail = returns && returns !== "None" ? ` -> ${returns}` : "";
  return `${callee}(${args.join(", ")})${tail}`;
}
