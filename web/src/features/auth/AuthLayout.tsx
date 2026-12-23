// Sign-in and registration: a white sheet on the sea, beside the island with the lighthouse.
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import type { CSSProperties, JSX } from "react";
import { Outlet } from "react-router";

import { IslandPicture } from "../../components/island/IslandPicture.tsx";
import { LIGHTHOUSE_ISLAND } from "../../components/island/lighthouse.ts";
import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { SchoolLogo } from "../../components/SchoolLogo.tsx";
import { Sea } from "../../components/Sea.tsx";
import { AppLink } from "../../shared/app-link.tsx";

const SHEET = {
  // The sheet is light: its focus rings are those of the rest of the app
  "--focus-outline-color": "var(--color-accent)",
  flexShrink: 0,
  minWidth: 0,
  color: "var(--color-text-primary)",
  backgroundColor: "var(--color-background-surface)",
  borderRadius: "var(--radius-container)",
} as CSSProperties;

export function AuthLayout(): JSX.Element {
  const narrow = useMediaQuery("(max-width: 54rem)");
  return (
    <Sea as="main" style={{ minHeight: "100dvh" }}>
      <HStack hAlign="between" vAlign="center" paddingInline={narrow ? 4 : 8} paddingBlock={narrow ? 3 : 5}>
        <AppLink href="/" style={{ textDecoration: "none" }}>
          <SchoolLogo compact={narrow} onDark />
        </AppLink>
        <LocaleSwitcher compact />
      </HStack>
      {/* On a phone the island takes what height the form leaves */}
      {narrow ? (
        <VStack
          paddingInline={5}
          style={{ flex: "1 1 0", minHeight: 0, maxHeight: "20rem", position: "relative" }}
        >
          <VStack style={{ position: "absolute", inset: 0 }}>
            <IslandPicture scene={LIGHTHOUSE_ISLAND} height={13} />
          </VStack>
        </VStack>
      ) : null}
      <HStack
        gap={8}
        hAlign="center"
        vAlign="center"
        paddingInline={narrow ? 3 : 8}
        style={{
          flex: narrow ? undefined : 1,
          paddingBlock: narrow ? "var(--spacing-3)" : "0 var(--spacing-8)",
        }}
      >
        <VStack width="100%" maxWidth="28rem" padding={narrow ? 5 : 8} style={SHEET}>
          <Outlet />
        </VStack>
        {narrow ? null : (
          <VStack style={{ flex: 1, minWidth: 0, maxWidth: "46rem", height: "min(78vh, 46rem)" }}>
            <IslandPicture scene={LIGHTHOUSE_ISLAND} height={13} />
          </VStack>
        )}
      </HStack>
    </Sea>
  );
}
