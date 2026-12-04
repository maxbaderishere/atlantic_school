// The Python panel: the program the blocks give, read-only, so the student sees what the
// blocks turn into. Hidden until the "Python" button is pressed; only then is it kept current.
// The code goes in as text (textContent), never as HTML.

/**
 * @param {{ panel: HTMLElement, code: HTMLElement, toggle: HTMLButtonElement, generate: () => string,
 *   empty: string }} parts panel: shown and hidden; code: where the text goes; toggle: the button;
 *   generate: the program; empty: what to show when the program is empty.
 * @returns {{ refresh: () => void }} refresh: the program may have changed.
 */
export function createCodeView({ panel, code, toggle, generate, empty }) {
  let frameRequested = false;

  const render = () => {
    frameRequested = false;
    if (!panel.hidden) {
      code.textContent = generate() || empty;
    }
  };

  // Dragging a block fires many events: generate at most once per frame
  const refresh = () => {
    if (!frameRequested && !panel.hidden) {
      frameRequested = true;
      requestAnimationFrame(render);
    }
  };

  toggle.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-pressed", String(!panel.hidden));
    refresh();
  });
  toggle.disabled = false;

  return { refresh };
}
