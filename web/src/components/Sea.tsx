// The sea the islands stand in: a dark surface in both themes, so its text and focus rings are light.
import { VStack } from "@astryxdesign/core/Layout";
import type { ComponentProps, CSSProperties, JSX } from "react";

export function Sea({ style, ...props }: ComponentProps<typeof VStack>): JSX.Element {
  const sea = {
    "--focus-outline-color": "var(--school-on-sea)",
    backgroundColor: "var(--school-sea)",
    color: "var(--school-on-sea)",
    ...style,
  } as CSSProperties;
  return <VStack {...props} style={sea} />;
}
