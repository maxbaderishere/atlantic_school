// The Python panel: the program the blocks give, read-only, so the student sees what the
// blocks turn into. Hidden until the "Python" button is pressed; only then is it kept current.
// The code goes in as text (textContent), never as HTML.

const EMPTY_PROGRAM = "# Пока пусто: прицепи блоки под «когда нажали «Запустить»»";

/**
 * @param {{ panel: HTMLElement, code: HTMLElement, toggle: HTMLButtonElement, generate: () => string }} parts
 *   panel: shown and hidden; code: where the text goes; toggle: the button; generate: the program.
 * @returns {{ refresh: () => void }} refresh: the program may have changed.
 */
export function createCodeView({ panel, code, toggle, generate }) {
  let frameRequested = false;

  const render = () => {
    frameRequested = false;
    if (!panel.hidden) {
      code.textContent = generate() || EMPTY_PROGRAM;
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
