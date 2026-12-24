// A big heading of the pages that greet people: the landing page and the home page of a guest.
import { Heading } from "@astryxdesign/core/Heading";
import type { ComponentProps, JSX } from "react";

export interface DisplayHeadingProps extends Omit<ComponentProps<typeof Heading>, "style"> {
  /** CSS font size; clamp() lets it follow the window. */
  size: string;
}

export function DisplayHeading({ size, ...props }: DisplayHeadingProps): JSX.Element {
  return (
    <Heading
      textWrap="balance"
      {...props}
      style={{
        fontFamily: "var(--school-font-display)",
        fontSize: size,
        fontWeight: 700,
        lineHeight: 1.15,
        letterSpacing: "-0.02em",
      }}
    />
  );
}
