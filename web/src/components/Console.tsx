// The console view: entries as text nodes (the output is the student's text), kept scrolled to the
// bottom while the reader is there.
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Text } from "@astryxdesign/core/Text";
import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from "react";

import type { ConsoleStore } from "./console-log.ts";

/** Within this many pixels of the bottom the panel counts as "at the bottom" and follows new output. */
const STICK_DISTANCE = 30;

/** The nearest ancestor that scrolls: ScrollableArea does not hand out its viewport. */
function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return element.parentElement;
}

/** Scrolls the viewport to its end. */
function scrollToEnd(viewport: HTMLElement): void {
  viewport.scrollTop = viewport.scrollHeight;
}

export function Console({ log, label }: { log: ConsoleStore; label: string }) {
  const entries = useSyncExternalStore(
    useCallback((listener: () => void) => log.subscribe(listener), [log]),
    useCallback(() => log.getSnapshot(), [log]),
  );
  const contentRef = useRef<HTMLPreElement>(null);
  const atBottom = useRef(true);

  useLayoutEffect(() => {
    const content = contentRef.current;
    const viewport = content && scrollParent(content);
    if (!viewport) return;
    const onScroll = (): void => {
      atBottom.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= STICK_DISTANCE;
    };
    viewport.addEventListener("scroll", onScroll);
    return () => viewport.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    const content = contentRef.current;
    const viewport = content && scrollParent(content);
    if (viewport && atBottom.current) scrollToEnd(viewport);
  }, [entries]);

  return (
    <ScrollableArea label={label} role="region" height="100%" padding={3}>
      <pre
        ref={contentRef}
        role="log"
        aria-live="polite"
        style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "var(--font-family-code)" }}
      >
        {entries.map(({ id, text, kind }) => (
          <Text
            key={id}
            type="inherit"
            color={kind === "system" ? "secondary" : undefined}

            {...(kind === "stderr" || kind === "error" ? { style: { color: "var(--color-error)" } } : {})}
          >
            {text}
          </Text>
        ))}
      </pre>
    </ScrollableArea>
  );
}
