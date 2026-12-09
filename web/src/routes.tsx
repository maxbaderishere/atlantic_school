// The pages of the app. Until phase 7 of docs/PLAN_react_migration.md they live under BASE (/next/),
// next to the old pages. The editor /blocks stands here under RequireSession (lazy: Blockly is its own
// chunk); /ide will join it in phase 5.
import { Suspense, lazy } from "react";
import { Outlet } from "react-router";
import type { RouteObject } from "react-router";

import { LoginPage } from "./features/auth/LoginPage.tsx";
import { RequireSession, SessionProvider } from "./features/auth/session.tsx";
import { HomePage } from "./features/home/HomePage.tsx";
import { StatusPage } from "./features/status/StatusPage.tsx";

const BlocksPage = lazy(() =>
  import("./features/blocks/BlocksPage.tsx").then((module) => ({ default: module.BlocksPage })),
);

export const routes: RouteObject[] = [
  { path: "/", element: <HomePage /> },
  {
    element: (
      <SessionProvider>
        <Outlet />
      </SessionProvider>
    ),
    children: [
      { path: "/login", element: <LoginPage /> },
      {
        element: <RequireSession />,
        children: [
          {
            path: "/blocks",
            element: (
              <Suspense fallback={null}>
                <BlocksPage />
              </Suspense>
            ),
          },
        ],
      },
    ],
  },
  { path: "*", element: <StatusPage /> },
];
