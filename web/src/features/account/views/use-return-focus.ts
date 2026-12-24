// The button that opens a form gives its place to it, so the focus has nowhere to go back to by itself.
import { useEffect, useRef } from "react";

/**
 * Focuses the button of a form that was closed, unless the focus went elsewhere.
 * @param openId The open form; null when none is.
 * @returns Gives each button its `ref`.
 */
export function useReturnFocus<Id extends string>(
  openId: Id | null,
): (id: Id) => (button: HTMLButtonElement | null) => void {
  const buttons = useRef(new Map<Id, HTMLButtonElement | null>());
  const last = useRef<Id | null>(null);
  useEffect(() => {
    if (last.current !== null && openId === null && document.activeElement === document.body) {
      buttons.current.get(last.current)?.focus();
    }
    last.current = openId;
  }, [openId]);
  return (id) => (button) => {
    buttons.current.set(id, button);
  };
}
