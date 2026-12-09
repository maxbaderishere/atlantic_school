// The console view: entries as text nodes (the output is the student's text), kept scrolled to the
// bottom while the reader is there (ScrollableArea hands out its viewport via ref and onScroll).
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Text } from "@astryxdesign/core/Text";
import { useCallback, useLayoutEffect, useRef, useSyncExternalStore, type UIEvent } from "react";

import type { ConsoleStore } from "./console-log.ts";

/** Within this many pixels of the bottom the panel counts as "at the bottom" and follows new output. */
const STICK_DISTANCE = 30;

/** Scrolls the viewport to its end. */
function scrollToEnd(viewport: HTMLElement): void {
  viewport.scrollTop = viewport.scrollHeight;
}

export function Console({ log, label }: { log: ConsoleStore; label: string }) {
  const entries = useSyncExternalStore(
    useCallback((listener: () => void) => log.subscribe(listener), [log]),
    useCallback(() => log.getSnapshot(), [log]),
  );
  const viewportRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport && atBottom.current) scrollToEnd(viewport);
  }, [entries]);

  const onScroll = useCallback((event: UIEvent<HTMLDivElement>): void => {
    const viewport = event.currentTarget;
    atBottom.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= STICK_DISTANCE;
  }, []);

  return (
    <ScrollableArea
      ref={viewportRef}
      onScroll={onScroll}
      label={label}
      role="region"
      height="100%"
      padding={3}
    >
      <pre
        role="log"
        aria-live="polite"
        style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "var(--font-family-code)" }}
      >
        {entries.map(({ id, text, kind }) => (
          <Text
            key={id}
            type="inherit"
            color={kind === "system" ? "secondary" : undefined}
            style={kind === "stderr" || kind === "error" ? { color: "var(--color-error)" } : undefined}
          >
            {text}
          </Text>
        ))}
      </pre>
    </ScrollableArea>
  );
}
