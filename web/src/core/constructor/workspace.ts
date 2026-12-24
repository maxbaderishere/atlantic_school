// The Blockly workspace of the page: where the student builds the program.

import type * as BlocklyModule from "blockly";
import type { BlocklyJson } from "./define.ts";
import { RENDERER_NAME, registerRenderer } from "./renderer.ts";
import type { Toolbox } from "./toolbox.ts";

/** A new program: one "when run", for the student to stack blocks under. */
export const STARTER = { blocks: { languageVersion: 0, blocks: [{ type: "mc_when_run", x: 40, y: 40 }] } };

/** Room around the toolbox's blocks in the flyout, in px. */
export const FLYOUT_MARGIN = 16;

/** The scale of toolbox blocks and the initial preview. */
const START_SCALE = 0.9;

/**
 * Blockly's flyout zooms with the workspace: zoomed in, its blocks cover the workspace,
 * zoomed out, they are too small to read. Here it keeps one scale, as in Scratch.
 * @returns A VerticalFlyout class for the `plugins` option of `Blockly.inject`.
 */
function fixedScaleFlyout(Blockly: typeof BlocklyModule): typeof BlocklyModule.VerticalFlyout {
  return class FixedScaleFlyout extends Blockly.VerticalFlyout {
    /** Room between the flyout's edge and its blocks; Blockly's 8 px puts the first block against the top bar. */
    override readonly MARGIN = FLYOUT_MARGIN;

    override getFlyoutScale(): number {
      return START_SCALE;
    }
  };
}

/** The name the school's Blockly theme is registered under. */
const THEME_NAME = "school";

/** The font of the blocks' text: Inter of the school's Astryx theme (themes/school/schoolTheme.ts), from npm (main.tsx). */
export const BLOCK_FONT = { family: '"Inter Variable", system-ui, sans-serif', weight: "600", size: 12 };

/**
 * Waits for the block font (Latin and Cyrillic), at most a few seconds: without it Blockly would
 * measure the blocks with the fallback font. Never rejects; the blocks then use the fallback.
 */
export async function loadBlockFont(): Promise<void> {
  const font = `${BLOCK_FONT.weight} ${BLOCK_FONT.size}pt ${BLOCK_FONT.family}`;
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 3000));
  await Promise.race([document.fonts.load(font, "Aa Аа Çç").catch(() => {}), timeout]);
}

/**
 * The school's Blockly theme (docs/design.md). Its colours are Astryx tokens: Blockly sets them
 * through CSS, so they follow the light and the dark theme. The cursor and the grid are SVG
 * attributes, where var() does not work, so they are literals (#0074e2 is --color-info of the
 * light theme). The insertion marker's colour goes to Block.setColour, which throws on var() and
 * leaves the half-made marker on the workspace as a phantom block, so it is a literal grey that
 * shows on both themes. Defined once per page.
 */
function schoolTheme(Blockly: typeof BlocklyModule): BlocklyModule.Theme {
  if (Blockly.registry.hasItem(Blockly.registry.Type.THEME, THEME_NAME)) {
    return Blockly.registry.getObject(Blockly.registry.Type.THEME, THEME_NAME) as BlocklyModule.Theme;
  }
  return Blockly.Theme.defineTheme(THEME_NAME, {
    name: THEME_NAME,
    base: Blockly.Themes.Classic,
    componentStyles: {
      workspaceBackgroundColour: "var(--color-background-body)",
      toolboxBackgroundColour: "var(--color-background-surface)",
      toolboxForegroundColour: "var(--color-text-primary)",
      flyoutBackgroundColour: "var(--color-background-surface)",
      flyoutForegroundColour: "var(--color-text-primary)",
      // opaque: through a see-through flyout the blocks under it look like phantom blocks
      flyoutOpacity: 1,
      scrollbarColour: "var(--color-text-secondary)",
      scrollbarOpacity: 0.3,
      insertionMarkerColour: "#808080",
      insertionMarkerOpacity: 0.4,
      cursorColour: "#0074e2",
    },
    fontStyle: BLOCK_FONT,
  });
}

/** The CSS custom property a toolbox row keeps its category's colour in, for its icon. */
export const CATEGORY_COLOUR_PROPERTY = "--mc-category-colour";

// Blockly creates its own HTML outside React. Use the same outlined icons in either locale.
const CATEGORY_PATHS: Record<string, string> = {
  events: "M14 2 4 14h7l-1 8 10-12h-7z",
  player: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z",
  world: "m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10",
  entities: "M6 16q6-10 12 0c5 9-4 4-6 4s-11 5-6-4ZM4 9v1m5-6v2m6-2v2m5 3v1",
  other: "M4 12h1m6 0h1m6 0h1",
  logic: "M6 5v14M6 12h6q6 0 6-6M4 4h4v3H4zM16 4h4v3h-4zM4 17h4v3H4z",
  loops: "M20 11a8 8 0 1 0-1 6M20 5v6h-6",
  math: "M3 7h7M6.5 3.5v7M14 7h7M3 17h7m4-2h7m-7 4h7",
  lists: "M3 5h1m5 0h12M3 12h1m5 0h12M3 19h1m5 0h12",
  variables: "M6 6l12 12M6 18 18 6",
  functions: "M18 4Q13 1 12 8L10 17Q9 23 5 20M7 11h10",
};

function iconCategory(Blockly: typeof BlocklyModule): typeof BlocklyModule.ToolboxCategory {
  return class IconCategory extends Blockly.ToolboxCategory {
    protected override createContainer_(): HTMLDivElement {
      const container = super.createContainer_();
      container.title = this.getName();
      return container;
    }

    protected override createIconDom_(): Element {
      const icon = super.createIconDom_();
      const id = this.toolboxItemDef_.id;
      if (!id || !CATEGORY_PATHS[id]) return icon;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "white");
      path.setAttribute("stroke-width", id === "other" ? "4" : "2");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      path.setAttribute("d", CATEGORY_PATHS[id]);
      svg.append(path);
      icon.append(svg);
      return icon;
    }
    protected override addColourBorder_(colour: string): void {
      if (colour) {
        this.rowDiv_?.style.setProperty(CATEGORY_COLOUR_PROPERTY, colour);
      }
    }
  };
}

let toolboxStyleRegistered = false;

/**
 * The toolbox in the school's type, with rows big enough for a child's click and a colour icon
 * per category; once per page, before the first inject.
 */
function registerToolboxStyle(Blockly: typeof BlocklyModule): void {
  if (toolboxStyleRegistered) {
    return;
  }
  toolboxStyleRegistered = true;
  // McConstructor is the only Blockly on the page, so its categories replace Blockly's own
  Blockly.registry.register(
    Blockly.registry.Type.TOOLBOX_ITEM,
    Blockly.ToolboxCategory.registrationName,
    iconCategory(Blockly),
    true,
  );
  // Blockly's own CSS: 22 px rows, 16px sans-serif labels, the icon hidden (it is for nested categories)
  Blockly.Css.register(`
.blocklyToolbox { border-inline-end: thin solid var(--color-border); }
.blocklyToolbox::before {
  content:var(--mc-toolbox-title); display:block; margin:var(--spacing-4);
  font: 780 1.25rem var(--font-family-body); color:var(--color-text-primary);
}
.blocklyToolboxCategoryContainer { margin:0; padding:0 var(--spacing-2); }
.blocklyToolboxCategoryContainer:nth-child(6)::before {
  content:""; display:block; margin:var(--spacing-2); border-top:thin solid var(--color-border);
}
.blocklyToolboxCategory {
  height:clamp(2.5rem,5.7vh,3.25rem); line-height:normal; margin:0; padding:0 var(--spacing-4) 0 var(--spacing-2);
  border-radius:var(--radius-element); display:flex; align-items:center;
}
.blocklyToolboxCategory:not(.blocklyToolboxSelected):hover { background-color:var(--color-background-muted); }
.blocklyTreeRowContentContainer { display:flex; align-items:center; padding-inline-start:var(--spacing-2); }
.blocklyToolboxCategoryIcon {
  visibility:visible; display:inline-flex !important; align-items:center; justify-content:center; width:1.875rem; height:1.875rem;
  border-radius:var(--radius-element); margin-right:var(--spacing-3); background:var(${CATEGORY_COLOUR_PROPERTY}, transparent);
}
.blocklyToolboxCategoryIcon svg { width:1.25rem; height:1.25rem; }
.blocklyToolboxCategory.blocklyToolboxSelected {
  background-color:color-mix(in srgb, var(${CATEGORY_COLOUR_PROPERTY}) 23%, transparent) !important;
}
.blocklyToolboxCategoryLabel { font: 650 1rem var(--font-family-body); color:var(--color-text-primary) !important; }
@media (max-width: 62rem) {
  .blocklyToolboxCategory { padding-inline:var(--spacing-1); }
  .blocklyToolboxCategoryIcon { margin-right:var(--spacing-1); width:1.5rem; height:1.5rem; }
  .blocklyToolboxCategoryLabel { font-size:0.875rem; }
}
@container blocks (max-width: 32rem) {
  .blocklyToolbox::before { content:none; }
  .blocklyToolboxCategoryContainer { padding-inline:var(--spacing-1); }
  .blocklyToolboxCategory { justify-content:center; min-width:var(--spacing-10); padding-inline:0; }
  .blocklyTreeRowContentContainer { padding-inline-start:0; }
  .blocklyToolboxCategoryIcon { margin-right:0; }
  /* Blockly names each tree item with aria-labelledby. Keep that label in the accessibility tree. */
  .blocklyToolboxCategoryLabel { position:absolute; width:0; overflow:hidden; white-space:nowrap; }
}
`);
  // Blockly hides its nested <svg> (a closed flyout's scrollbar, for one) with the display="none"
  // attribute, but Astryx's reset.css sets `svg { display: block }`, and a CSS rule beats the attribute.
  Blockly.Css.register('.injectionDiv svg[display="none"] { display: none; }');
}

export interface OpenWorkspace {
  workspace: BlocklyModule.WorkspaceSvg;
  /** Stops following the container's size and removes the workspace from the page. */
  dispose(): void;
}

/**
 * Opens the workspace in the container.
 * @param Blockly Blockly with the McConstructor blocks installed.
 * @param container Sized by CSS; the workspace follows its size.
 * @param options.media URL of Blockly's media folder, ending in "/" (BLOCKLY_MEDIA_URL).
 * @param options.state The workspace to open; a new program when omitted or when it cannot be loaded.
 */
export function createWorkspace(
  Blockly: typeof BlocklyModule,
  container: HTMLElement,
  options: { toolbox: Toolbox; media: string; state?: BlocklyJson },
): OpenWorkspace {
  const { toolbox, media, state = STARTER } = options;
  registerToolboxStyle(Blockly);
  registerRenderer(Blockly);
  const workspace = Blockly.inject(container, {
    toolbox: toolbox as BlocklyModule.utils.toolbox.ToolboxDefinition,
    media,
    renderer: RENDERER_NAME,
    theme: schoolTheme(Blockly),
    trashcan: true,
    zoom: { controls: false, wheel: true, startScale: 1, minScale: 0.4, maxScale: 2.5 },
    plugins: { flyoutsVerticalToolbox: fixedScaleFlyout(Blockly) },
    // a literal: an SVG attribute; grey at 30 % shows on the light and the dark background
    grid: { spacing: 24, length: 3, colour: "#8080804d", snap: true },
  });
  // Blocks lying apart from "when run" do not run: show them greyed out
  workspace.addChangeListener(Blockly.Events.disableOrphans);
  try {
    Blockly.serialization.workspaces.load(state, workspace);
  } catch {
    Blockly.serialization.workspaces.load(STARTER, workspace);
  }

  // The container changes size with the window
  const observer = new ResizeObserver(() => Blockly.svgResize(workspace));
  observer.observe(container);
  return {
    workspace,
    dispose() {
      observer.disconnect();
      workspace.dispose();
    },
  };
}

/**
 * Opens a saved program to look at: no toolbox, the blocks cannot be moved or changed.
 * @param Blockly Blockly with the McConstructor blocks installed.
 * @param container Sized by CSS; the workspace follows its size.
 * @param options.media URL of Blockly's media folder, ending in "/" (BLOCKLY_MEDIA_URL).
 * @param options.state The program, from readProject().
 * @throws {Error} The program cannot be loaded; nothing stays in the container.
 */
export function openPreview(
  Blockly: typeof BlocklyModule,
  container: HTMLElement,
  { media, state }: { media: string; state: BlocklyJson },
): OpenWorkspace {
  registerToolboxStyle(Blockly); // once per page before the first inject, also when the editor opens later
  registerRenderer(Blockly);
  const workspace = Blockly.inject(container, {
    readOnly: true,
    media,
    renderer: RENDERER_NAME,
    theme: schoolTheme(Blockly),
    // the wheel scrolls the page the preview is on
    zoom: { controls: true, wheel: false, startScale: START_SCALE, minScale: 0.3, maxScale: 2.5 },
    move: { scrollbars: true, drag: true, wheel: false },
  });
  workspace.addChangeListener(Blockly.Events.disableOrphans);
  try {
    Blockly.serialization.workspaces.load(state, workspace);
  } catch (err) {
    workspace.dispose();
    throw err;
  }
  // The whole program at a glance, but a small one is not blown up
  workspace.zoomToFit();
  if (workspace.getScale() > START_SCALE) {
    workspace.setScale(START_SCALE);
    workspace.scrollCenter();
  }

  const observer = new ResizeObserver(() => Blockly.svgResize(workspace));
  observer.observe(container);
  return {
    workspace,
    dispose() {
      observer.disconnect();
      workspace.dispose();
    },
  };
}

/**
 * Replaces the program in the workspace, for example with a saved project's. When the state cannot
 * be loaded, the workspace gets its program back and the error is thrown. Undo starts over.
 * @param state Blockly.serialization.workspaces.save() of a workspace.
 */
export function replaceWorkspace(
  Blockly: typeof BlocklyModule,
  workspace: BlocklyModule.Workspace,
  state: BlocklyJson,
): void {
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
