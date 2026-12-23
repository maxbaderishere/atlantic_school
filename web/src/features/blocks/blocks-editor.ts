// The logic of the McConstructor page (/blocks) without React: an EditorPage for the editor shell
// and a ProjectAdapter, around one Blockly workspace. Was constructor/main.js.
// The blocks become Python (registry.ts), which runs in the same worker and through the same
// `mc` module as the Python IDE: the page sends it as main.py.
//
// The console of the page starts closed. When the program fails, the error is explained in the student's
// language and shown by itself on the block it came from (errors.ts, error-marker.ts); an error
// that no block can be found for is shown on the "when run" block. The language changes without
// a reload (setLocale), so there is no draft of the workspace.
//
// The student sees blocks only, never the Python: it is generated on every run (program.ts), and
// projects are saved as Blockly's JSON of the workspace (project.ts), so a project follows changes
// to the generators and the language.
import type * as BlocklyModule from "blockly";

import { createErrorMarker } from "../../core/constructor/error-marker.ts";
import type { ErrorMarker } from "../../core/constructor/error-marker.ts";
import { explainError, locateError } from "../../core/constructor/errors.ts";
import type { Program } from "../../core/constructor/program.ts";
import { PROJECT_FORMAT, readProject, toProject } from "../../core/constructor/project.ts";
import { BLOCK_BY_TYPE, BLOCKS, ENTRY_TYPES, workspaceToProgram } from "../../core/constructor/registry.ts";
import type { BlocklyKit } from "../../core/constructor/registry.ts";
import { buildToolbox } from "../../core/constructor/toolbox.ts";
import {
  STARTER,
  createWorkspace,
  loadBlockFont,
  replaceWorkspace,
} from "../../core/constructor/workspace.ts";
import type { OpenWorkspace } from "../../core/constructor/workspace.ts";
import { BLOCKLY_MEDIA_URL } from "../../core/config.ts";
import { ENTRY_FILE } from "../../core/protocol.ts";
import type { ErrorDetails } from "../../core/protocol.ts";
import type { Locale } from "../../core/shared/locale.ts";
import type { ProjectAdapter } from "../../core/shared/project-session.ts";
import { uiText } from "../../core/shared/ui-text.ts";
import type { EditorPage } from "../ide/Ide.tsx";
import type { ExplainedError } from "../ide/run-session.ts";
import { KIT, applyLocale } from "./blockly-kit.ts";

export interface BlocksEditorOptions {
  /** The language the blocks open in; setLocale() changes it. */
  locale: Locale;
  /** KIT by default. */
  kit?: BlocklyKit;
  /** BLOCKLY_MEDIA_URL by default. */
  media?: string;
  /** The toolbar subscribes to the live workspace while the editor is open. */
  onWorkspace?: (workspace: BlocklyModule.WorkspaceSvg | null) => void;
  /** loadBlockFont by default. */
  loadFont?: () => Promise<void>;
}

export interface BlocksEditor extends EditorPage {
  project: ProjectAdapter;
  dispose(): void;
  /** The element Blockly fills: the page's callback ref. */
  setContainer(element: HTMLElement | null): void;
  /**
   * The language of the blocks. Before load it is the language load opens in; after, the toolbox and
   * the blocks switch in place and the program stays. Clears the error mark.
   */
  setLocale(locale: Locale): void;
  /** The open workspace; null before load and after dispose. */
  getWorkspace(): BlocklyModule.WorkspaceSvg | null;
}

export function createBlocksEditor(options: BlocksEditorOptions): BlocksEditor {
  const { kit = KIT, media = BLOCKLY_MEDIA_URL, loadFont = loadBlockFont } = options;
  let locale = options.locale;
  let container: HTMLElement | null = null;
  let opened: OpenWorkspace | null = null;
  let marker: ErrorMarker | null = null;
  /** The program of the last run: its lines map errors to blocks. */
  let lastRun: Program | null = null;
  let onKeyDown: ((event: KeyboardEvent) => void) | null = null;
  let generation = 0;

  const current = (): { workspace: BlocklyModule.WorkspaceSvg; marker: ErrorMarker } => {
    if (!opened || !marker) {
      throw new Error("The blocks editor is not loaded");
    }
    return { workspace: opened.workspace, marker };
  };

  /** The top "when run" block, for errors that belong to no block. */
  const firstEntryBlock = (workspace: BlocklyModule.WorkspaceSvg): BlocklyModule.BlockSvg | null =>
    workspace.getTopBlocks(true).find((block) => ENTRY_TYPES.has(block.type)) ?? null;

  const project: ProjectAdapter = {
    language: PROJECT_FORMAT,
    save: () => toProject(kit.Blockly, current().workspace),
    open(data) {
      const { workspace, marker: shown } = current();
      shown.clear();
      replaceWorkspace(kit.Blockly, workspace, readProject(data).workspace);
    },
    reset() {
      const { workspace, marker: shown } = current();
      shown.clear();
      replaceWorkspace(kit.Blockly, workspace, STARTER);
    },
    onChange(listener) {
      const { workspace } = current();
      const wrapper = (event: BlocklyModule.Events.Abstract): void => {
        if (!event.isUiEvent) {
          listener();
        }
      };
      workspace.addChangeListener(wrapper);
      return () => {
        workspace.removeChangeListener(wrapper);
      };
    },
  };

  return {
    project,

    async load({ onRun }) {
      const mine = ++generation;
      // Blockly measures the text of blocks once: their font must be there before the workspace opens
      await loadFont();
      if (mine !== generation) {
        return; // disposed meanwhile: a newer load opens the workspace
      }
      if (!container) {
        throw new Error("McConstructor has no element for Blockly");
      }
      applyLocale(kit, locale);
      opened = createWorkspace(kit.Blockly, container, { toolbox: buildToolbox(BLOCKS, locale), media });
      options.onWorkspace?.(opened.workspace);
      marker = createErrorMarker(kit.Blockly, opened.workspace, uiText(locale).errorTitle);

      onKeyDown = (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          onRun();
        }
      };
      document.addEventListener("keydown", onKeyDown);
    },

    getFiles() {
      lastRun = workspaceToProgram(current().workspace, kit.generator);
      return { [ENTRY_FILE]: lastRun.code };
    },

    onRunStart: () => marker?.clear(),

    explainError(_error: string, details: ErrorDetails | null): ExplainedError | null {
      if (!details || !lastRun || !opened || !marker) {
        return null; // Python did not start: the message as it is
      }
      const { workspace } = opened;
      const { blockId, input } = locateError(lastRun, details);
      const block = (blockId ? workspace.getBlockById(blockId) : null) ?? firstEntryBlock(workspace);
      const arg = input && block ? BLOCK_BY_TYPE.get(block.type)?.docs[locale]?.args?.[input] : null;
      const message = explainError(details, locale, { arg });
      if (block) {
        marker.show(block.id, block.id === blockId ? input : null, message);
      }
      // No `technical`: the console is on the page, and the student of McConstructor never sees Python
      return { message };
    },

    dispose() {
      generation++;
      if (onKeyDown) {
        document.removeEventListener("keydown", onKeyDown);
        onKeyDown = null;
      }
      opened?.dispose();
      opened = null;
      options.onWorkspace?.(null);
      marker = null;
      lastRun = null;
    },

    setContainer(element) {
      container = element;
    },

    setLocale(next) {
      if (next === locale) {
        return;
      }
      locale = next;
      if (!opened || !marker) {
        return; // not open yet: load() opens it in the new language
      }
      // Blockly takes the texts of a block when it is created, so the open blocks are made anew:
      // the messages and the block definitions first, then the toolbox, then the blocks from
      // their saved state (the ids stay, so lastRun still finds the blocks).
      const { workspace } = opened;
      applyLocale(kit, next);
      workspace.updateToolbox(buildToolbox(BLOCKS, next));
      marker.clear();
      marker = createErrorMarker(kit.Blockly, workspace, uiText(next).errorTitle);
      replaceWorkspace(kit.Blockly, workspace, kit.Blockly.serialization.workspaces.save(workspace));
    },

    getWorkspace: () => opened?.workspace ?? null,
  };
}
