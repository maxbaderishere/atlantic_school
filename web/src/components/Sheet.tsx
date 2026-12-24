// The white sheet of the home page and the profile, and the parts the blocks of the home page share.
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Heading, Text } from "@astryxdesign/core/Text";
import type { ComponentType, CSSProperties, JSX, ReactNode, SVGProps } from "react";

export const SHEET_STYLE: CSSProperties = {
  borderRadius: "var(--school-radius-sheet)",
  padding: "clamp(var(--spacing-5), 2vw, 1.75rem)",
};

export function Sheet({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Card padding={0} style={SHEET_STYLE}>
      {children}
    </Card>
  );
}

export function SheetTitle({
  icon,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: ReactNode;
}): JSX.Element {
  return (
    <HStack gap={2} align="center" style={{ minHeight: "var(--spacing-8)" }}>
      <Icon icon={icon} size="md" />
      <Heading level={2} style={{ fontSize: "1.06rem", fontWeight: 600, letterSpacing: "-0.02em" }}>
        {children}
      </Heading>
    </HStack>
  );
}

/** The quieter words next to a large title. */
export function Note({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Text color="secondary" style={{ fontSize: "1rem" }}>
      {children}
    </Text>
  );
}
