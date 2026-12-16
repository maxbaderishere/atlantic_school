// True on a narrow screen (a phone), where the tables of the panel keep fewer columns: squeezed to
// a phone's width, every column would break its words in the middle.
import { useSyncExternalStore } from "react";

const NARROW = "(max-width: 640px)";

function subscribe(listener: () => void): () => void {
  if (typeof window.matchMedia !== "function") {
    return () => {};
  }
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function snapshot(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(NARROW).matches;
}

export function useNarrow(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
