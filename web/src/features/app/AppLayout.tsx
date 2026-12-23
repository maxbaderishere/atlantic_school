import { Layout, VStack } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import type { JSX } from "react";
import { Outlet, useMatch } from "react-router";

import { defaultThemeSlug, themes } from "../../astryx-themes.ts";
import { ThemeModeProvider } from "../../shared/theme-mode.tsx";
import { AuthLayout } from "../auth/AuthLayout.tsx";
import { AppHeader } from "./AppHeader.tsx";

/** The gap between the window and what floats in it: the header here, the sheets of the editors in Ide. */
export const FRAME = "clamp(var(--spacing-2), 1vw, var(--spacing-3))";

export function AppLayout(): JSX.Element {
  const login = useMatch("/login");
  // Remount on entry and exit so the saved preference is read only in the app.
  return (
    <ThemeModeProvider key={login ? "login" : "app"} initial={login ? "light" : undefined}>
      {(mode) => (
        <Theme theme={themes[defaultThemeSlug]} mode={mode}>
          {login ? (
            <AuthLayout />
          ) : (
            <Layout
              height="fill"
              padding={0}
              header={
                <VStack style={{ padding: FRAME, paddingBottom: 0 }}>
                  <AppHeader />
                </VStack>
              }
              content={<Outlet />}
              // Layout paints nothing itself: without it the dark theme shows the browser's own black canvas
              style={{
                backgroundColor: "var(--color-background-body)",
                backgroundImage:
                  "radial-gradient(ellipse 80% 9rem at 35% 0, var(--school-wave) 97%, transparent)",
                backgroundRepeat: "no-repeat",
              }}
            />
          )}
        </Theme>
      )}
    </ThemeModeProvider>
  );
}
