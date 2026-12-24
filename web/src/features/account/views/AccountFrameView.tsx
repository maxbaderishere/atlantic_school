// The frame of a page of the account: its title, with the page below. The side menu leads between them.
import { LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import type { JSX } from "react";

import { PageTitle } from "../../../components/PageTitle.tsx";
import type { AccountFrameViewProps } from "./contract.ts";

export function AccountFrameView({ title, children }: AccountFrameViewProps): JSX.Element {
  const isPhone = useMediaQuery("(max-width: 48rem)");
  return (
    <LayoutContent
      role="main"
      padding={0}
      style={{
        padding: `var(--spacing-8) ${isPhone ? "var(--spacing-4)" : "var(--spacing-10)"} var(--spacing-6)`,
      }}
    >
      <VStack gap={5} width="100%" maxWidth="86rem" style={{ marginInline: "auto" }}>
        <PageTitle>{title}</PageTitle>
        {children}
      </VStack>
    </LayoutContent>
  );
}
