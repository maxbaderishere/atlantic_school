// Saved projects on an editor page: the open project's name in the toolbar (#project, its name in
// #project-name) opens a menu (#project-menu): Save (#save, also Ctrl+S), My projects (#projects-open,
// the list of projects) and New project (#project-new). #save-status says whether the work is saved.
// A named project also saves by itself
// a moment after each change (project-session.js); work that was never saved asks for a name.
// The dialog is built here; texts come from ui-text.js. Names go in through textContent.

import { placeMenu } from "./menu.js";
import { NeedsNameError, createProjectSession } from "./project-session.js";
import { fillIn } from "./ui-text.js";

/**
 * Small element helper.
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
 * Starts the projects of the page; call once the editor is loaded.
 * @param {object} options
 * @param {import("./project-session.js").ProjectAdapter} options.adapter
 * @param {import("./projects-api.js").ProjectsApi} options.api
 * @param {string} options.userId
 * @param {import("./locale.js").Locale} options.locale
 * @param {Readonly<Record<string, string>>} options.text Interface texts (uiText(locale)).
 * @returns {Promise<import("./project-session.js").ProjectSession>}
 */
export async function mountProjects({ adapter, api, userId, locale, text }) {
  const projectButton = /** @type {HTMLButtonElement} */ (document.getElementById("project"));
  const projectName = document.getElementById("project-name");
  const saveStatus = document.getElementById("save-status");
  const menu = document.getElementById("project-menu");
  const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById("save"));

  /** What to tell the student about a failed request. */
  const describe = (err) => {
    if (err?.code === "name_taken") return text.nameTaken;
    if (err?.code === "too_many_projects") return text.tooManyProjects;
    if (err?.code === "project_not_found") return text.projectNotFound;
    if (err?.code === "project_changed") return text.projectChanged;
    if (err?.code === "network") return text.networkError;
    if (err?.status) return fillIn(text.serverError, { status: err.status });
    return fillIn(text.projectBroken, { error: err?.message ?? err });
  };

  // --- The dialog: a name form on top, the list of projects below ---
  const nameInput = /** @type {HTMLInputElement} */ (h("input", {
    type: "text", required: true, maxLength: 64, autocomplete: "off", placeholder: text.projectName,
  }));
  const nameError = h("p", { className: "projects-error", role: "alert" });
  const nameSubmit = h("button", { type: "submit", className: "primary" });
  const nameCancel = h("button", { type: "button", textContent: text.cancel });
  const nameForm = /** @type {HTMLFormElement} */ (h("form", { className: "projects-name", hidden: true }, [
    h("label", {}, [text.projectName, nameInput]), h("div", { className: "projects-row" }, [nameSubmit, nameCancel]), nameError,
  ]));
  const listError = h("p", { className: "projects-error", role: "alert" });
  const list = h("ul", { className: "projects-list" });
  const newButton = h("button", { type: "button", className: "primary", textContent: text.newProject });
  const closeButton = h("button", { type: "button", className: "projects-close", textContent: "✕", title: text.close });
  closeButton.setAttribute("aria-label", text.close);
  const dialog = /** @type {HTMLDialogElement} */ (h("dialog", { className: "projects-dialog" }, [
    h("header", {}, [h("h2", { textContent: text.myProjects }), closeButton]),
    nameForm, newButton, listError, list,
  ]));
  document.body.append(dialog);

  /** @type {{ kind: "create" } | { kind: "rename", id: number } | null} */
  let naming = null;

  const session = createProjectSession({ adapter, api, userId, onState: render });

  /** The toolbar follows the state. */
  function render(state) {
    projectName.textContent = state.project?.name ?? text.untitled;
    projectButton.title = text.myProjects;
    projectButton.disabled = false;
    const labels = { saved: text.saved, changed: text.changed, saving: text.saving, error: text.notSaved };
    saveStatus.textContent = state.project ? labels[state.status] : text.notSaved;
    saveStatus.dataset.state = state.project ? state.status : "unsaved";
    saveStatus.title = state.status === "error" ? fillIn(text.saveFailed, { error: describe(state.error) }) : "";
    saveButton.disabled = state.project !== null && (state.status === "saved" || state.status === "saving");
  }

  placeMenu(projectButton, menu);
  /** A menu item: closes the menu, then acts. */
  const fromMenu = (action) => () => {
    menu.hidePopover();
    action();
  };

  /** Unsaved work would be lost: ask first. */
  const mayDiscard = () => session.state().project !== null || !session.hasUnsavedWork()
    || window.confirm(text.confirmDiscard);

  /** Runs a dialog action; a failure is shown in the dialog. */
  const attempt = async (action, where = listError) => {
    where.textContent = "";
    try {
      await action();
      return true;
    } catch (err) {
      where.textContent = describe(err);
      return false;
    }
  };

  const formatDate = (iso) => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
  };

  /** Fills the list of projects from the server. */
  async function refreshList() {
    list.replaceChildren();
    await attempt(async () => {
      const projects = await session.list();
      const openId = session.state().project?.id;
      if (projects.length === 0) {
        list.append(h("li", { className: "projects-empty", textContent: text.noProjects }));
      }
      for (const project of projects) {
        const open = h("button", { type: "button", className: "projects-open", textContent: project.name });
        open.addEventListener("click", () => openProject(project.id));
        const rename = h("button", { type: "button", textContent: "✎", title: text.rename });
        rename.setAttribute("aria-label", text.rename);
        rename.addEventListener("click", () => askName({ kind: "rename", id: project.id }, project.name));
        const remove = h("button", { type: "button", textContent: "🗑", title: text.delete });
        remove.setAttribute("aria-label", text.delete);
        remove.addEventListener("click", () => removeProject(project));
        const item = h("li", {}, [open, h("time", { textContent: formatDate(project.updated_at) }), rename, remove]);
        item.classList.toggle("current", project.id === openId);
        list.append(item);
      }
    });
  }

  function showDialog() {
    hideName();
    if (!dialog.open) {
      dialog.showModal();
    }
    refreshList();
  }

  /** Shows the name form: for saving new work, or for renaming a project. */
  function askName(what, name = "") {
    naming = what;
    nameSubmit.textContent = what.kind === "create" ? text.save : text.rename;
    nameInput.value = name;
    nameError.textContent = "";
    nameForm.hidden = false;
    if (!dialog.open) {
      dialog.showModal();
      refreshList();
    }
    nameInput.focus();
    nameInput.select();
  }

  function hideName() {
    naming = null;
    nameForm.hidden = true;
  }

  async function openProject(id) {
    if (id === session.state().project?.id || !mayDiscard()) {
      return;
    }
    if (await attempt(() => session.open(id))) {
      dialog.close();
    }
  }

  async function removeProject(project) {
    if (!window.confirm(fillIn(text.confirmDelete, { name: project.name }))) {
      return;
    }
    await attempt(() => session.remove(project.id));
    await refreshList();
  }

  async function saveNow() {
    try {
      await session.save();
    } catch (err) {
      if (err instanceof NeedsNameError) {
        askName({ kind: "create" });
      }
      // other failures: the Save button turns red and says why
    }
  }

  nameForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name || !naming) {
      return;
    }
    const what = naming;
    const done = await attempt(
      () => (what.kind === "create" ? session.saveAs(name) : session.rename(what.id, name)),
      nameError,
    );
    if (!done) {
      return;
    }
    hideName();
    if (what.kind === "create") {
      dialog.close();
    } else {
      await refreshList();
    }
  });
  nameCancel.addEventListener("click", hideName);
  closeButton.addEventListener("click", () => dialog.close());
  const startNew = async () => {
    if (mayDiscard() && await attempt(() => session.newProject())) {
      dialog.close();
    }
  };
  newButton.addEventListener("click", startNew);

  saveButton.addEventListener("click", fromMenu(saveNow));
  document.getElementById("projects-open").addEventListener("click", fromMenu(showDialog));
  document.getElementById("project-new").addEventListener("click", fromMenu(startNew));
  // Capture: before the editor (Monaco, Blockly) sees the keys. event.code: the key "S" in any layout
  window.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === "KeyS") {
      event.preventDefault();
      if (!dialog.open) {
        saveNow();
      }
    }
  }, { capture: true });
  window.addEventListener("beforeunload", (event) => {
    if (session.hasUnsavedWork()) {
      event.preventDefault();
      event.returnValue = ""; // older browsers ask only with this
    }
  });

  await session.start();
  return session;
}
