// The "Documentation" panel of the Python IDE: the reference of mc (ide/reference.js) on the left
// of the editor. A submodule is a drop-down ("mc.world"), its functions and classes are drop-downs
// inside it. The button in the toolbar opens and closes the panel; the page remembers which.
// Texts go in through text nodes only.

import { fillIn } from "../shared/ui-text.js";
import { loadMcApi } from "./mc-api.js";
import { mcReference } from "./reference.js";

/** localStorage key: "1" while the panel is open. */
const OPEN_KEY = "mcide.docsOpen";

/**
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {(Node | string)[]} [children]
 * @returns {HTMLElement}
 */
function h(tag, props = {}, children = []) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

/**
 * Connects the button and the panel. The manifest of mc is loaded when the panel first opens.
 * @param {{ button: HTMLButtonElement, panel: HTMLElement, locale: import("../shared/locale.js").Locale,
 *   text: Record<string, string>, load?: typeof loadMcApi }} options
 */
export function mountDocsPanel({ button, panel, locale, text, load = loadMcApi }) {
  const body = h("div", { className: "docs-body" });
  const close = h("button", { type: "button", className: "docs-close", textContent: "✕", title: text.close });
  close.setAttribute("aria-label", text.close);
  panel.replaceChildren(h("header", {}, [h("h2", { id: "docs-title", textContent: text.docsTitle }), close]), body);
  panel.setAttribute("aria-labelledby", "docs-title");

  let loaded = false;
  const fill = async () => {
    loaded = true;
    body.replaceChildren(h("p", { className: "docs-note", textContent: text.docsLoading }));
    try {
      body.replaceChildren(...mcReference(await load(), locale).map(sectionView));
    } catch (error) {
      loaded = false;
      body.replaceChildren(h("p", { className: "docs-note docs-error", textContent: fillIn(text.docsFailed, { error: String(error) }) }));
    }
  };

  const show = (open) => {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    try {
      localStorage.setItem(OPEN_KEY, open ? "1" : "0");
    } catch {
      // private mode: the panel just does not remember
    }
    if (open && !loaded) {
      fill();
    }
  };

  button.setAttribute("aria-controls", panel.id);
  button.title = text.docs;
  button.addEventListener("click", () => show(panel.hidden));
  close.addEventListener("click", () => {
    show(false);
    button.focus();
  });
  let remembered = null;
  try {
    remembered = localStorage.getItem(OPEN_KEY);
  } catch {
    // no storage: closed
  }
  show(remembered === "1");
  button.disabled = false;
}

/** @param {import("./reference.js").RefSection} section */
function sectionView(section) {
  const summary = h("summary", {}, [
    h("code", { textContent: section.title }),
    h("span", { className: "docs-count", textContent: String(section.entries.length) }),
  ]);
  return h("details", { className: "docs-module" }, [
    summary,
    h("p", { className: "docs-text", textContent: section.summary }),
    ...section.entries.map(entryView),
  ]);
}

/** @param {import("./reference.js").RefEntry} entry */
function entryView(entry) {
  const parts = [h("summary", {}, [h("code", { textContent: entry.name })])];
  if (entry.signature) {
    parts.push(h("pre", { className: "docs-signature", textContent: entry.signature }));
  }
  parts.push(h("p", { className: "docs-text", textContent: entry.summary }));
  const params = entry.params.filter((param) => param.text);
  if (params.length) {
    parts.push(h("dl", { className: "docs-params" }, params.flatMap((param) => [
      h("dt", {}, [h("code", { textContent: param.name })]),
      h("dd", { textContent: param.text }),
    ])));
  }
  if (entry.members.length) {
    parts.push(h("ul", { className: "docs-members" }, entry.members.map((member) => h("li", {}, [
      h("code", { textContent: member.signature ?? member.name }),
      h("span", { textContent: member.text }),
    ]))));
  }
  return h("details", { className: `docs-entry docs-${entry.kind}` }, parts);
}
