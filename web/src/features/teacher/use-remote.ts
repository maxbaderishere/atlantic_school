// Loading of one thing from the server for a screen: loading, ready or failed, and a way to ask again.
import { useCallback, useEffect, useState } from "react";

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

  useEffect(() => {
    let active = true;
    load().then(
      (data) => {
        if (active) {
          setState({ status: "ready", data });
        }
      },
      (error: unknown) => {
        if (active) {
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
    try {
      setState({ status: "ready", data: await load() });
    } catch (error) {
      setState({ status: "failed", error });
    }
  }, [load]);

  const update = useCallback((change: (data: T) => T) => {
    setState((current) =>
      current.status === "ready" ? { status: "ready", data: change(current.data) } : current,
    );
  }, []);

  return { state, reload, refresh, update };
}
