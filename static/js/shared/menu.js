// Toolbar menus: an element with the popover attribute, opened by a button with popovertarget.
// The browser opens and closes it (a click outside or Esc closes it too); here it is placed under
// its button, since CSS anchor positioning is not in every browser yet.

/**
 * Places the menu under its button each time it opens and focuses its first enabled item.
 * @param {HTMLElement} button
 * @param {HTMLElement} menu
 * @param {"left" | "right"} [edge] Which edge of the menu lines up with the button's.
 */
export function placeMenu(button, menu, edge = "left") {
  menu.addEventListener("toggle", (event) => {
    if (/** @type {ToggleEvent} */ (event).newState !== "open") {
      return;
    }
    const box = button.getBoundingClientRect();
    menu.style.top = `${box.bottom + 6}px`;
    if (edge === "right") {
      menu.style.left = "auto";
      menu.style.right = `${document.documentElement.clientWidth - box.right}px`;
    } else {
      menu.style.left = `${box.left}px`;
    }
    /** @type {HTMLElement | null} */ (menu.querySelector("button:not(:disabled), select"))?.focus();
  });
}
