// The pages of the app. Until phase 7 of docs/PLAN_react_migration.md they live under BASE (/next/),
// next to the old pages. The editors (/ide, /blocks) will stand here under RequireSession in phases 5-6.
import { Outlet } from "react-router";
import type { RouteObject } from "react-router";

import { LoginPage } from "./features/auth/LoginPage.tsx";
import { SessionProvider } from "./features/auth/session.tsx";
import { HomePage } from "./features/home/HomePage.tsx";
import { StatusPage } from "./features/status/StatusPage.tsx";

export const routes: RouteObject[] = [
  { path: "/", element: <HomePage /> },
  {
    element: (
      <SessionProvider>
        <Outlet />
      </SessionProvider>
    ),
    children: [{ path: "/login", element: <LoginPage /> }],
  },
  { path: "*", element: <StatusPage /> },
];
