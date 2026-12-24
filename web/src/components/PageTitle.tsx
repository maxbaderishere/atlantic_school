// The title of a page next to the side menu.
import { Heading } from "@astryxdesign/core/Text";
import type { JSX, ReactNode } from "react";

/** @param children The title; null keeps its place while it is not known. */
export function PageTitle({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Heading
      level={1}
      style={{
        fontSize: "clamp(1.8rem, 2.6vw, 2.25rem)",
        lineHeight: 1.15,
        minHeight: "1.15em",
        fontWeight: 680,
        letterSpacing: "-0.04em",
      }}
    >
      {children}
    </Heading>
  );
}
