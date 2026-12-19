import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import type { JSX } from "react";

/** The browser tab uses a square, light-theme rendering of this mark (school-icon.png). */
export function SchoolMark({ width = "2.4rem" }: { width?: string }): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      data-testid="school-mark"
      viewBox="0 0 40 44"
      width={width}
      style={{ flexShrink: 0 }}
    >
      <path d="M1 11 20 1 39 11 20 21Z" fill="var(--color-border-green)" />
      <path d="M1 11 20 21V43L1 33Z" fill="var(--color-accent)" />
      <path d="M39 11 20 21V43L39 33Z" fill="var(--color-text-green)" />
      <path
        d="M14 23 7 24 14 32M26 23 33 24 26 32"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="3"
      />
    </svg>
  );
}

export function SchoolLogo({ compact = false }: { compact?: boolean }): JSX.Element {
  return (
    <HStack vAlign="center" gap={2}>
      <SchoolMark width={compact ? "1.8rem" : "clamp(2rem, 9vw, 2.4rem)"} />
      <Text
        color="primary"
        style={{
          fontSize: compact ? "1.1rem" : "clamp(1rem, 4.5vw, 1.45rem)",
          fontWeight: 800,
          letterSpacing: "-0.05em",
        }}
      >
        Atlantic School
      </Text>
    </HStack>
  );
}
