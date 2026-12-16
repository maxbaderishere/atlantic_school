// The pages of the app. Until phase 7 of docs/PLAN_react_migration.md they live under BASE (/next/),
// next to the old pages. Every page is under the session and AppLayout (the main header). The
// editors /blocks and /ide stand here under RequireSession (lazy: Blockly and Monaco are chunks of
// their own).
import { Suspense, lazy } from "react";
import type { RouteObject } from "react-router";

import { AppLayout } from "./features/app/AppLayout.tsx";
import { LoginPage } from "./features/auth/LoginPage.tsx";
import { RequireRole, RequireSession, STAFF_ROLES, SessionProvider } from "./features/auth/session.tsx";
import { HomePage } from "./features/home/HomePage.tsx";
import { StatusPage } from "./features/status/StatusPage.tsx";
import { TeacherPage } from "./features/teacher/TeacherPage.tsx";

const BlocksPage = lazy(() =>
  import("./features/blocks/BlocksPage.tsx").then((module) => ({ default: module.BlocksPage })),
);

const PythonPage = lazy(() =>
  import("./features/python/PythonPage.tsx").then((module) => ({ default: module.PythonPage })),
);

export const routes: RouteObject[] = [
  {
    element: (
      <SessionProvider>
        <AppLayout />
      </SessionProvider>
    ),
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/login", element: <LoginPage /> },
      {
        element: <RequireSession />,
        children: [
          {
            // Every address below /teacher is guarded too: a student never reaches the panel
            path: "/teacher",
            element: <RequireRole roles={STAFF_ROLES} />,
            children: [
              { index: true, element: <TeacherPage /> },
              { path: "*", element: <TeacherPage /> },
            ],
          },
          {
            path: "/blocks",
            element: (
              <Suspense fallback={null}>
                <BlocksPage />
              </Suspense>
            ),
          },
          {
            path: "/ide",
            element: (
              <Suspense fallback={null}>
                <PythonPage />
              </Suspense>
            ),
          },
        ],
      },
      { path: "*", element: <StatusPage /> },
    ],
  },
];
