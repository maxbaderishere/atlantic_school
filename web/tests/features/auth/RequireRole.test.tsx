import { screen } from "@testing-library/react";
import { createElement } from "react";
import type { ComponentType, JSX } from "react";
import { Outlet } from "react-router";
import { describe, expect, it } from "vitest";

import * as sessionModule from "../../../src/features/auth/session.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

// RequireRole does not exist yet: it is found by name, so that typecheck stays green.
const requireRole = Reflect.get(sessionModule, "RequireRole") as
  ComponentType<{ roles: string[] }> | undefined;

function guarded(roles: string[]): JSX.Element {
  return requireRole ? createElement(requireRole, { roles }) : <Outlet />;
}

function routes(roles: string[]): Parameters<typeof renderRoutes>[0] {
  return [
    { path: "/", element: <p>home</p> },
    { path: "/login", element: <p>login</p> },
    {
      element: <sessionModule.RequireSession />,
      children: [
        {
          path: "/teacher",
          element: guarded(roles),
          children: [
            { index: true, element: <p>panel</p> },
            { path: "*", element: <p>panel below</p> },
          ],
        },
      ],
    },
  ];
}

const STAFF = ["teacher", "admin"];

describe("RequireRole", () => {
  it.fails("a student at /teacher lands on the home page", async () => {
    const { router } = renderRoutes(routes(STAFF), { path: "/teacher", session: testSession("student") });
    expect(await screen.findByText("home")).toBeTruthy();
    expect(router.state.location.pathname).toBe("/");
    expect(screen.queryByText("panel")).toBeNull();
  });

  it.fails("a student at an address below /teacher lands on the home page", async () => {
    renderRoutes(routes(STAFF), { path: "/teacher/groups", session: testSession("student") });
    expect(await screen.findByText("home")).toBeTruthy();
    expect(screen.queryByText("panel below")).toBeNull();
  });

  it("a student never sees the panel, also while the session is loading", async () => {
    const { refresh } = renderRoutes(routes(STAFF), {
      path: "/teacher",
      setupRefresh: (r) => r.mockImplementation(() => new Promise(() => {})),
    });
    expect(screen.queryByText("panel")).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });

  it.fails("a student never sees the panel on the way to the home page", async () => {
    const seen: boolean[] = [];
    const observer = new MutationObserver(() => seen.push(screen.queryByText("panel") !== null));
    observer.observe(document.body, { childList: true, subtree: true });
    renderRoutes(routes(STAFF), { path: "/teacher", session: testSession("student") });
    await screen.findByText("home");
    observer.disconnect();
    expect(seen).not.toContain(true);
  });

  it("a guest is sent to the login page with next", async () => {
    const { router } = renderRoutes(routes(STAFF), { path: "/teacher/groups" });
    expect(await screen.findByText("login")).toBeTruthy();
    expect(router.state.location.search).toBe("?next=%2Fteacher%2Fgroups");
  });

  it("a teacher and an admin get in", async () => {
    for (const role of ["teacher", "admin"] as const) {
      const { unmount } = renderRoutes(routes(STAFF), { path: "/teacher", session: testSession(role) });
      expect(await screen.findByText("panel")).toBeTruthy();
      unmount();
    }
  });

  it.fails("an admin-only route keeps a teacher out and lets an admin in", async () => {
    const teacher = renderRoutes(routes(["admin"]), { path: "/teacher", session: testSession("teacher") });
    expect(await screen.findByText("home")).toBeTruthy();
    expect(screen.queryByText("panel")).toBeNull();
    teacher.unmount();
    renderRoutes(routes(["admin"]), { path: "/teacher", session: testSession("admin") });
    expect(await screen.findByText("panel")).toBeTruthy();
  });
});
