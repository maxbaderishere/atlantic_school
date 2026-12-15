// Studio console panel: compact terminal header strip + auto-scrolling monospace output log.
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, Stack, StackItem } from "@astryxdesign/core/Layout";
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { CommandLineIcon } from "@heroicons/react/24/outline";
import { useCallback, useLayoutEffect, useRef, useSyncExternalStore, type JSX, type UIEvent } from "react";

import type { ConsoleStore } from "./console-log.ts";

/** Within this many pixels of the bottom the panel counts as "at the bottom" and follows new output. */
const STICK_DISTANCE = 30;

/** Scrolls the viewport to its end. */
function scrollToEnd(viewport: HTMLElement): void {
  viewport.scrollTop = viewport.scrollHeight;
}

export function Console({ log, label }: { log: ConsoleStore; label: string }): JSX.Element {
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
    <Stack direction="vertical" height="100%">
      <Section variant="muted" paddingInline={3} paddingBlock={1.5} dividers={["bottom"]}>
        <HStack gap={2} align="center">
          <Icon icon={CommandLineIcon} size="xsm" color="secondary" />
          <Text type="supporting" weight="semibold" color="secondary">
            {label}
          </Text>
        </HStack>
      </Section>
      <StackItem size="fill">
        <ScrollableArea
          ref={viewportRef}
          onScroll={onScroll}
          label={label}
          role="region"
          // By default the area scrolls only once it has measured an overflow, after the effect above:
          // a program that prints everything at once would leave the reader at the first line.
          stickyContainment="always"
          height="100%"
          padding={3}
        >
          <pre
            role="log"
            aria-live="polite"
            style={{
              margin: 0,
              whiteSpace: "pre-wrap",
              fontFamily: "var(--font-family-code)",
              fontSize: "var(--text-code-size)",
              lineHeight: "var(--text-code-leading)",
            }}
          >
            {entries.map(({ id, text, kind }) => (
              <Text
                key={id}
                type="inherit"
                color={kind === "system" ? "secondary" : undefined}
                style={
                  kind === "stderr" || kind === "error" ? { color: "var(--color-text-error)" } : undefined
                }
              >
                {text}
              </Text>
            ))}
          </pre>
        </ScrollableArea>
      </StackItem>
    </Stack>
  );
}
