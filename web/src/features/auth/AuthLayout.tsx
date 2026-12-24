// Sign-in and registration: the white sheet with the form on the water of the home page.
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import type { JSX } from "react";
import { Outlet } from "react-router";

import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { SchoolLogo } from "../../components/SchoolLogo.tsx";
import { Sheet } from "../../components/Sheet.tsx";
import { Swell } from "../../components/Swell.tsx";
import { AppLink } from "../../shared/app-link.tsx";

export function AuthLayout(): JSX.Element {
  const narrow = useMediaQuery("(max-width: 48rem)");
  return (
    <VStack
      as="main"
      style={{
        minHeight: "100dvh",
        backgroundColor: "var(--color-background-body)",
        // The swell lies on this background, under everything else
        position: "relative",
        isolation: "isolate",
      }}
    >
      <Swell />
      <HStack hAlign="between" vAlign="center" paddingInline={narrow ? 4 : 8} paddingBlock={narrow ? 3 : 5}>
        <AppLink href="/" style={{ textDecoration: "none" }}>
          <SchoolLogo compact={narrow} />
        </AppLink>
        <LocaleSwitcher compact />
      </HStack>
      <VStack
        hAlign="center"
        vAlign={narrow ? "start" : "center"}
        paddingInline={narrow ? 4 : 8}
        style={{ flex: 1, paddingBlock: "var(--spacing-3) var(--spacing-8)" }}
      >
        <VStack width="100%" maxWidth="26rem">
          <Sheet>
            <Outlet />
          </Sheet>
        </VStack>
      </VStack>
    </VStack>
  );
}
