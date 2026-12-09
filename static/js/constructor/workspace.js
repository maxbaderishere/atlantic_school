// The Blockly workspace of the page: where the student builds the program.

import { BLOCKLY_URL } from "../config.js";
import { RENDERER_NAME, registerRenderer } from "./renderer.js";

/** A new program: one "when run", for the student to stack blocks under. */
export const STARTER = { blocks: { languageVersion: 0, blocks: [{ type: "mc_when_run", x: 40, y: 40 }] } };

/** The workspace's scale when it opens; the toolbox's blocks always have it. */
const START_SCALE = 0.9;

/**
 * Blockly's flyout zooms with the workspace: zoomed in, its blocks cover the workspace,
 * zoomed out, they are too small to read. Here it keeps one scale, as in Scratch.
 * @param {any} Blockly
 * @returns {any} A VerticalFlyout class for the `plugins` option of `Blockly.inject`.
 */
function fixedScaleFlyout(Blockly) {
  return class FixedScaleFlyout extends Blockly.VerticalFlyout {
    getFlyoutScale() {
      return START_SCALE;
    }
  };
}

/** The name the school's Blockly theme is registered under. */
const THEME_NAME = "school";

/** The font of the blocks' text: Onest from school.css, loaded by the page's <link>. */
const BLOCK_FONT = { family: '"Onest Variable", system-ui, sans-serif', weight: "600", size: 12 };

/**
 * Waits for the block font (Latin and Cyrillic), at most a few seconds: without it Blockly would
 * measure the blocks with the fallback font. Never rejects; the blocks then use the fallback.
 * @returns {Promise<void>}
 */
export async function loadBlockFont() {
  const font = `${BLOCK_FONT.weight} ${BLOCK_FONT.size}pt ${BLOCK_FONT.family}`;
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
  await Promise.race([document.fonts.load(font, "Aa Аа Çç").catch(() => {}), timeout]);
}

/**
 * The school's Blockly theme (docs/design.md): a sky workspace, a white toolbox and flyout,
 * stone scrollbars. Defined once per page.
 * @param {any} Blockly
 * @returns {any} The theme.
 */
function schoolTheme(Blockly) {
  if (Blockly.registry.hasItem(Blockly.registry.Type.THEME, THEME_NAME)) {
    return Blockly.registry.getObject(Blockly.registry.Type.THEME, THEME_NAME);
  }
  return Blockly.Theme.defineTheme(THEME_NAME, {
    base: Blockly.Themes.Classic,
    componentStyles: {
      workspaceBackgroundColour: "#e6eef4",
      toolboxBackgroundColour: "#f6f9fb",
      toolboxForegroundColour: "#1e2630",
      flyoutBackgroundColour: "#d3dfe8",
      flyoutForegroundColour: "#1e2630",
      flyoutOpacity: 0.96,
      scrollbarColour: "#6b7785",
      scrollbarOpacity: 0.5,
      insertionMarkerColour: "#1e2630",
      insertionMarkerOpacity: 0.25,
      cursorColour: "#3567c8",
    },
    fontStyle: BLOCK_FONT,
  });
}


/**
 * Opens the workspace in the container.
 * @param {any} Blockly Blockly with the McConstructor blocks installed.
 * @param {HTMLElement} container Sized by CSS; the workspace follows its size.
 * @param {{ toolbox: object, state?: object }} options
 *   state: the workspace to open (a project's
 *   `workspace`), a new program when omitted or when it cannot be loaded.
 * @returns {any} The workspace.
 */
export function createWorkspace(Blockly, container, { toolbox, state = STARTER }) {
  registerRenderer(Blockly);
  const workspace = Blockly.inject(container, {
    toolbox,
    // Blockly's sprites and sounds from the same CDN: under COEP they need CORP headers
    media: `${BLOCKLY_URL}media/`,
    renderer: RENDERER_NAME,
    theme: schoolTheme(Blockly),
    trashcan: true,
    zoom: { controls: true, wheel: true, startScale: START_SCALE, minScale: 0.4, maxScale: 2.5 },
    plugins: { flyoutsVerticalToolbox: fixedScaleFlyout(Blockly) },
    grid: { spacing: 24, length: 3, colour: "#c3d2dd", snap: true },
  });
  // Blocks lying apart from "when run" do not run: show them greyed out
  workspace.addChangeListener(Blockly.Events.disableOrphans);
  try {
    Blockly.serialization.workspaces.load(state, workspace);
  } catch {
    Blockly.serialization.workspaces.load(STARTER, workspace);
  }

  // The container changes size with the window
  new ResizeObserver(() => Blockly.svgResize(workspace)).observe(container);
  return workspace;
}

/**
 * Replaces the program in the workspace, for example with a saved project's. When the state cannot
 * be loaded, the workspace gets its program back and the error is thrown. Undo starts over.
 * @param {any} Blockly
 * @param {any} workspace
 * @param {object} state Blockly.serialization.workspaces.save() of a workspace.
 */
export function replaceWorkspace(Blockly, workspace, state) {
  const before = Blockly.serialization.workspaces.save(workspace);
  try {
    Blockly.serialization.workspaces.load(state, workspace);
  } catch (err) {
    Blockly.serialization.workspaces.load(before, workspace);
    throw err;
  } finally {
    workspace.clearUndo();
  }
}
