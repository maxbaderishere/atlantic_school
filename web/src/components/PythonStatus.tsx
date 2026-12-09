// The Python dot: gold while it loads, green when ready, red when it failed.
import { StatusDot } from "@astryxdesign/core/StatusDot";
import type { JSX } from "react";

export type PythonStatusState = "loading" | "ready" | "error";

const VARIANTS = { loading: "warning", ready: "success", error: "error" } as const;

export function PythonStatus({ state, tooltip }: { state: PythonStatusState; tooltip: string }): JSX.Element {
  return (
    <StatusDot variant={VARIANTS[state]} label={tooltip} tooltip={tooltip} isPulsing={state === "loading"} />
  );
}
