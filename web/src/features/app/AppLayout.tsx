import { Layout, VStack } from "@astryxdesign/core/Layout";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Theme } from "@astryxdesign/core/theme";
import type { JSX } from "react";
import { Outlet, useMatch } from "react-router";

import { defaultThemeSlug, themes } from "../../astryx-themes.ts";
import { Swell } from "../../components/Swell.tsx";
import { ThemeModeProvider } from "../../shared/theme-mode.tsx";
import { AuthLayout } from "../auth/AuthLayout.tsx";
import { useSession } from "../auth/session.tsx";
import { AppHeader } from "./AppHeader.tsx";

/** The gap between the window and what floats in it: the header here, the sheets of the editors in Ide. */
export const FRAME = "clamp(var(--spacing-2), 1vw, var(--spacing-3))";

export function AppLayout(): JSX.Element {
  const login = useMatch("/login");
  const { state } = useSession();
  const isHome = useMatch("/") !== null && state.status === "signedIn";
  const compact = useMediaQuery("(max-width: 48rem)");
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
                <VStack
                  style={
                    isHome && !compact
                      ? { padding: "var(--spacing-4) var(--spacing-6) 0" }
                      : { padding: FRAME, paddingBottom: 0 }
                  }
                >
                  {isHome ? <Swell /> : null}
                  <AppHeader />
                </VStack>
              }
              content={<Outlet />}
              // Layout paints nothing itself: without it the dark theme shows the browser's own black canvas
              style={{
                backgroundColor: "var(--color-background-body)",
                backgroundImage: isHome
                  ? undefined
                  : "radial-gradient(ellipse 80% 9rem at 35% 0, var(--school-wave) 97%, transparent)",
                backgroundRepeat: "no-repeat",
                // The swell lies on this background, under everything else
                position: "relative",
                isolation: "isolate",
              }}
            />
          )}
        </Theme>
      )}
    </ThemeModeProvider>
  );
}
