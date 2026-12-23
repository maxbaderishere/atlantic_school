// The console under the canvas: a bar that opens and closes it, and the auto-scrolling output log.
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, Stack, StackItem } from "@astryxdesign/core/Layout";
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { ChevronDownIcon, ChevronUpIcon, CommandLineIcon } from "@heroicons/react/24/outline";
import { useCallback, useLayoutEffect, useRef, useSyncExternalStore, type JSX, type UIEvent } from "react";

import type { ConsoleStore } from "./console-log.ts";

/** Within this many pixels of the bottom the panel counts as "at the bottom" and follows new output. */
const STICK_DISTANCE = 30;

/** Scrolls the viewport to its end. */
function scrollToEnd(viewport: HTMLElement): void {
  viewport.scrollTop = viewport.scrollHeight;
}

export interface ConsoleProps {
  log: ConsoleStore;
  label: string;
  /** Closed, only the bar is shown; the log keeps collecting the output. */
  isOpen: boolean;
  onToggle: () => void;
}

export function Console({ log, label, isOpen, onToggle }: ConsoleProps): JSX.Element {
  return (
    <Stack direction="vertical" height="100%">
      <Section variant="section" paddingInline={2} paddingBlock={1} dividers={[isOpen ? "bottom" : "top"]}>
        <HStack align="center">
          <Button
            label={label}
            variant="ghost"
            icon={<Icon icon={CommandLineIcon} size="sm" />}
            endContent={<Icon icon={isOpen ? ChevronDownIcon : ChevronUpIcon} size="sm" />}
            aria-expanded={isOpen}
            onClick={onToggle}
          />
        </HStack>
      </Section>
      {isOpen ? (
        <StackItem size="fill">
          <Output log={log} label={label} />
        </StackItem>
      ) : null}
    </Stack>
  );
}

function Output({ log, label }: { log: ConsoleStore; label: string }): JSX.Element {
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
      // By default the area scrolls only once it has measured an overflow, after the effect above:
      // a program that prints everything at once would leave the reader at the first line.
      stickyContainment="always"
      height="100%"
      padding={4}
    >
      <pre
        role="log"
        aria-live="polite"
        style={{
          margin: 0,
          whiteSpace: "pre-wrap",
          fontFamily: "var(--font-family-code)",
          fontSize: "0.875rem",
          lineHeight: 1.65,
        }}
      >
        {entries.map(({ id, text, kind }) => (
          <Text
            key={id}
            type="inherit"
            color={kind === "system" ? "secondary" : undefined}
            style={kind === "stderr" || kind === "error" ? { color: "var(--color-text-error)" } : undefined}
          >
            {text}
          </Text>
        ))}
      </pre>
    </ScrollableArea>
  );
}
