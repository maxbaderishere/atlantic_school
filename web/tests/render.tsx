// Wrapper for page tests: the app's providers and frame (AppLayout, the main header) around a
// memory router.
import { Theme } from "@astryxdesign/core/theme";
import { render } from "@testing-library/react";
import { StrictMode } from "react";
import { RouterProvider, createMemoryRouter } from "react-router";
import type { RouteObject } from "react-router";
import { vi } from "vitest";
import type { Mock } from "vitest";

import { defaultThemeSlug, themes } from "../src/astryx-themes.ts";
import type { Session } from "../src/core/auth.ts";
import type { Locale } from "../src/core/shared/locale.ts";
import { AppLayout } from "../src/features/app/AppLayout.tsx";
import { SessionProvider } from "../src/features/auth/session.tsx";
import { AppLinks } from "../src/shared/app-link.tsx";
import { LocaleProvider } from "../src/shared/i18n.tsx";
import { ThemeModeProvider } from "../src/shared/theme-mode.tsx";

/** A signed-in user; a student unless the test asks for another role. */
export function testSession(role: Session["user"]["role"] = "student"): Session {
  return {
    accessToken: "token-1",
    user: { id: "user-1", username: "maks", mc_nick: "Steve", role },
  };
}

export interface RenderRoutesOptions {
  /** Start address, "/" by default. */
  path?: string;
  /** "ru" by default. */
  locale?: Locale;
  /** What refresh returns, null by default. */
  session?: Session | null;
  /** Replaces the refresh mock before the first render (to make the first check fail). */
  setupRefresh?: (refresh: Mock<() => Promise<Session | null>>) => void;
}

export function renderRoutes(
  routes: RouteObject[],
  { path = "/", locale = "ru", session = null, setupRefresh }: RenderRoutesOptions = {},
): {
  router: ReturnType<typeof createMemoryRouter>;
  refresh: Mock<() => Promise<Session | null>>;
  signOut: Mock<(loginPage: string) => Promise<void>>;
  unmount: () => void;
} {
  localStorage.clear();
  const refresh = vi.fn(async (): Promise<Session | null> => session);
  setupRefresh?.(refresh);
  const signOut = vi.fn<(loginPage: string) => Promise<void>>(async () => {});
  const router = createMemoryRouter(
    [
      {
        element: (
          <AppLinks>
            <SessionProvider refresh={refresh} signOut={signOut}>
              <AppLayout />
            </SessionProvider>
          </AppLinks>
        ),
        children: routes,
      },
    ],
    { initialEntries: [path] },
  );
  const { unmount } = render(
    <StrictMode>
      <ThemeModeProvider>
        {(mode) => (
          <Theme theme={themes[defaultThemeSlug]} mode={mode}>
            <LocaleProvider initial={locale}>
              <RouterProvider router={router} />
            </LocaleProvider>
          </Theme>
        )}
      </ThemeModeProvider>
    </StrictMode>,
  );
  return { router, refresh, signOut, unmount };
}
