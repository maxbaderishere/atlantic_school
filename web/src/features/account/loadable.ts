// What `useRemote` knows, in the words of the account views.
import type { RemoteHandle } from "../teacher/use-remote.ts";
import type { Loadable } from "./views/contract.ts";

export function loadable<T>({ state, reload }: RemoteHandle<T>): Loadable<T> {
  switch (state.status) {
    case "loading":
      return { status: "loading" };
    case "failed":
      return { status: "failed", retry: reload };
    case "ready":
      return { status: "ready", data: state.data };
  }
}
