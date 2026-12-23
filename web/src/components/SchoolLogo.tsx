import { HStack } from "@astryxdesign/core/HStack";
import type { JSX } from "react";

import icon from "./school-icon.png";

// The pixel letters of the word mark, on a grid of 6 units.
const ATLANTIC =
  "M117 27h24v6h-24zM111 33h12v6h-12zM135 33h12v6h-12zM111 39h12v6h-12zM135 39h12v6h-12zM111 45h36v6h-36zM111 51h12v6h-12zM135 51h12v6h-12zM111 57h12v6h-12zM135 57h12v6h-12zM111 63h12v6h-12zM135 63h12v6h-12zM153 27h36v6h-36zM153 33h36v6h-36zM165 39h12v6h-12zM165 45h12v6h-12zM165 51h12v6h-12zM165 57h12v6h-12zM165 63h12v6h-12zM195 27h12v6h-12zM195 33h12v6h-12zM195 39h12v6h-12zM195 45h12v6h-12zM195 51h12v6h-12zM195 57h12v6h-12zM195 63h30v6h-30zM237 27h24v6h-24zM231 33h12v6h-12zM255 33h12v6h-12zM231 39h12v6h-12zM255 39h12v6h-12zM231 45h36v6h-36zM231 51h12v6h-12zM255 51h12v6h-12zM231 57h12v6h-12zM255 57h12v6h-12zM231 63h12v6h-12zM255 63h12v6h-12zM273 27h12v6h-12zM303 27h12v6h-12zM273 33h18v6h-18zM303 33h12v6h-12zM273 39h24v6h-24zM303 39h12v6h-12zM273 45h12v6h-12zM291 45h24v6h-24zM273 51h12v6h-12zM297 51h18v6h-18zM273 57h12v6h-12zM303 57h12v6h-12zM273 63h12v6h-12zM303 63h12v6h-12zM321 27h36v6h-36zM321 33h36v6h-36zM333 39h12v6h-12zM333 45h12v6h-12zM333 51h12v6h-12zM333 57h12v6h-12zM333 63h12v6h-12zM363 27h24v6h-24zM369 33h12v6h-12zM369 39h12v6h-12zM369 45h12v6h-12zM369 51h12v6h-12zM369 57h12v6h-12zM363 63h24v6h-24zM399 27h30v6h-30zM393 33h12v6h-12zM393 39h12v6h-12zM393 45h12v6h-12zM393 51h12v6h-12zM393 57h12v6h-12zM399 63h30v6h-30z";
const SCHOOL =
  "M459 27h30v6h-30zM453 33h12v6h-12zM453 39h12v6h-12zM459 45h24v6h-24zM477 51h12v6h-12zM477 57h12v6h-12zM453 63h30v6h-30zM501 27h30v6h-30zM495 33h12v6h-12zM495 39h12v6h-12zM495 45h12v6h-12zM495 51h12v6h-12zM495 57h12v6h-12zM501 63h30v6h-30zM537 27h12v6h-12zM561 27h12v6h-12zM537 33h12v6h-12zM561 33h12v6h-12zM537 39h12v6h-12zM561 39h12v6h-12zM537 45h36v6h-36zM537 51h12v6h-12zM561 51h12v6h-12zM537 57h12v6h-12zM561 57h12v6h-12zM537 63h12v6h-12zM561 63h12v6h-12zM585 27h24v6h-24zM579 33h12v6h-12zM603 33h12v6h-12zM579 39h12v6h-12zM603 39h12v6h-12zM579 45h12v6h-12zM603 45h12v6h-12zM579 51h12v6h-12zM603 51h12v6h-12zM579 57h12v6h-12zM603 57h12v6h-12zM585 63h24v6h-24zM627 27h24v6h-24zM621 33h12v6h-12zM645 33h12v6h-12zM621 39h12v6h-12zM645 39h12v6h-12zM621 45h12v6h-12zM645 45h12v6h-12zM621 51h12v6h-12zM645 51h12v6h-12zM621 57h12v6h-12zM645 57h12v6h-12zM627 63h24v6h-24zM663 27h12v6h-12zM663 33h12v6h-12zM663 39h12v6h-12zM663 45h12v6h-12zM663 51h12v6h-12zM663 57h12v6h-12zM663 63h30v6h-30z";

/** The block of the school: the icon of its Minecraft server, also the icon of the browser tab. */
export function SchoolMark({ width = "2.4rem" }: { width?: string }): JSX.Element {
  return (
    <img
      src={icon}
      alt=""
      data-testid="school-mark"
      style={{ width, height: width, flexShrink: 0, imageRendering: "pixelated" }}
    />
  );
}

export function SchoolLogo({
  compact = false,
  onDark = false,
}: {
  compact?: boolean;
  /** On the dark bar of the main header. */
  onDark?: boolean;
}): JSX.Element {
  return (
    <HStack vAlign="center" gap={2}>
      <SchoolMark width={compact ? "1.6rem" : "1.9rem"} />
      <svg
        role="img"
        aria-label="Atlantic School"
        viewBox="111 27 582 42"
        style={{ width: compact ? "8rem" : "10.5rem", height: "auto", flexShrink: 0 }}
      >
        <path fill={onDark ? "var(--school-bar-text)" : "var(--color-text-primary)"} d={ATLANTIC} />
        <path fill={onDark ? "var(--school-bar-accent)" : "var(--color-accent)"} d={SCHOOL} />
      </svg>
    </HStack>
  );
}
