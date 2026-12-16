// Renders the app's real routes on a fake panel server, for the panel screens.
import { afterEach } from "vitest";

import type { Locale } from "../../../src/core/shared/locale.ts";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";
import type { fakePanelServer } from "./fake-panel-server.ts";

type Server = ReturnType<typeof fakePanelServer>;

let restore: (() => void) | null = null;

afterEach(() => {
  restore?.();
  restore = null;
});

export function renderPanel(
  path: string,
  server: Server,
  { role = "admin", locale = "ru" }: { role?: "student" | "teacher" | "admin"; locale?: Locale } = {},
) {
  restore = server.install();
  // The root route of routes.tsx brings its own session and frame; the helper brings the test ones
  return renderRoutes(routes[0]!.children!, { path, locale, session: testSession(role) });
}
