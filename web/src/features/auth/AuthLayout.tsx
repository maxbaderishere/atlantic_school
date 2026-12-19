import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import type { JSX } from "react";
import { Outlet } from "react-router";

import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { SchoolLogo } from "../../components/SchoolLogo.tsx";
import { AppLink } from "../../shared/app-link.tsx";
import lighthouse from "./lighthouse.webp";

export function AuthLayout(): JSX.Element {
  const narrow = useMediaQuery("(max-width: 48rem)");
  return (
    <HStack
      as="main"
      gap={0}
      vAlign="stretch"
      style={{ minHeight: "100dvh", backgroundColor: "var(--color-background-surface)" }}
    >
      <VStack width={narrow ? "100%" : "max(27rem, 44%)"} padding={narrow ? 4 : 8} gap={6}>
        <HStack hAlign="between" vAlign="center">
          <AppLink href="/" style={{ textDecoration: "none" }}>
            <SchoolLogo compact={narrow} />
          </AppLink>
          <LocaleSwitcher compact />
        </HStack>
        <VStack style={{ flex: 1 }} hAlign="center" vAlign="center" paddingBlock={4}>
          <VStack width="100%" maxWidth="28rem">
            <Outlet />
          </VStack>
        </VStack>
      </VStack>
      {!narrow && (
        <VStack
          aria-hidden="true"
          style={{
            flex: 1,
            backgroundImage: "url(" + lighthouse + ")",
            backgroundPosition: "center",
            backgroundSize: "cover",
          }}
        />
      )}
    </HStack>
  );
}
