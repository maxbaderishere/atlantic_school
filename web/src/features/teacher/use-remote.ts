// Loading of one thing from the server for a screen: loading, ready or failed, and a way to ask again.
import { useCallback, useEffect, useRef, useState } from "react";

export type Remote<T> =
  { status: "loading" } | { status: "ready"; data: T } | { status: "failed"; error: unknown };

export interface RemoteHandle<T> {
  state: Remote<T>;
  /** Shows the loading state and asks again ("try again"). */
  reload: () => void;
  /** Asks again without the loading state: the list stays on the screen until the answer. */
  refresh: () => Promise<void>;
  /** Replaces the data that is on the screen, when a change returned its new form. */
  update: (change: (data: T) => T) => void;
}

/**
 * @param load Gets the data; keep it stable (useCallback), a new one loads again.
 */
export function useRemote<T>(load: () => Promise<T>): RemoteHandle<T> {
  const [state, setState] = useState<Remote<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // The number of the newest request: the answer of an older one that comes late is dropped
  const newest = useRef(0);

  useEffect(() => {
    // Off for another `load` and for a screen that is gone
    let active = true;
    const request = ++newest.current;
    load().then(
      (data) => {
        if (active && request === newest.current) {
          setState({ status: "ready", data });
        }
      },
      (error: unknown) => {
        if (active && request === newest.current) {
          setState({ status: "failed", error });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  const refresh = useCallback(async () => {
    const request = ++newest.current;
    let next: Remote<T>;
    try {
      next = { status: "ready", data: await load() };
    } catch (error) {
      next = { status: "failed", error };
    }
    if (request === newest.current) {
      setState(next);
    }
  }, [load]);

  const update = useCallback((change: (data: T) => T) => {
    setState((current) =>
      current.status === "ready" ? { status: "ready", data: change(current.data) } : current,
    );
  }, []);

  return { state, reload, refresh, update };
}
