import { Layout, VStack } from "@astryxdesign/core/Layout";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Theme } from "@astryxdesign/core/theme";
import type { JSX } from "react";
import { Outlet, useLocation, useMatch } from "react-router";

import { defaultThemeSlug, themes } from "../../astryx-themes.ts";
import { Swell } from "../../components/Swell.tsx";
import { ThemeModeProvider } from "../../shared/theme-mode.tsx";
import { AuthLayout } from "../auth/AuthLayout.tsx";
import { useSession } from "../auth/session.tsx";
import { AppHeader } from "./AppHeader.tsx";
import { SchoolSideNav } from "./SchoolNav.tsx";
import { isEditorPath } from "./StudioMenu.tsx";

/** The gap between the sheets that float on a page. */
export const FRAME = "clamp(var(--spacing-2), 1vw, var(--spacing-3))";

/** The gap between the sides of the window and what floats in it; the same on every page. */
export const EDGE = "clamp(var(--spacing-2), 1.67vw, var(--spacing-6))";

export function AppLayout(): JSX.Element {
  const login = useMatch("/login");
  const { pathname } = useLocation();
  const { state } = useSession();
  const phone = useMediaQuery("(max-width: 48rem)");
  const rail = useMediaQuery("(max-width: 64rem)");
  // An editor needs the whole window, and a phone opens the menu from the header
  const hasSideNav = state.status === "signedIn" && !phone && !isEditorPath(pathname);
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
                <VStack style={{ paddingInline: EDGE, paddingTop: phone ? FRAME : "var(--spacing-4)" }}>
                  <Swell />
                  <AppHeader />
                </VStack>
              }
              start={
                hasSideNav ? (
                  <VStack
                    height="100%"
                    style={{
                      flexShrink: 0,
                      boxSizing: "border-box",
                      paddingBlock: "var(--spacing-6)",
                      paddingInlineStart: EDGE,
                    }}
                  >
                    <SchoolSideNav isRail={rail} />
                  </VStack>
                ) : null
              }
              content={<Outlet />}
              // Layout paints nothing itself: without it the dark theme shows the browser's own black canvas
              style={{
                backgroundColor: "var(--color-background-body)",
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
