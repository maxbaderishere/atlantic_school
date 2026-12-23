// The pages of the app. Until phase 7 of docs/PLAN_react_migration.md they live under BASE (/next/),
// next to the old pages. Every page is under the session and AppLayout (the main header). The
// editors /blocks and /ide stand here under RequireSession (lazy: Blockly and Monaco are chunks of
// their own).
import { Suspense, lazy } from "react";
import { Navigate } from "react-router";
import type { RouteObject } from "react-router";

import { AccountLayout } from "./features/account/AccountLayout.tsx";
import { LessonsPage } from "./features/account/LessonsPage.tsx";
import { OverviewPage } from "./features/account/OverviewPage.tsx";
import { PaymentsPage } from "./features/account/PaymentsPage.tsx";
import { ProgressPage } from "./features/account/ProgressPage.tsx";
import { SettingsPage } from "./features/account/SettingsPage.tsx";
import { AppLayout } from "./features/app/AppLayout.tsx";
import { LoginPage } from "./features/auth/LoginPage.tsx";
import { RequireRole, RequireSession, STAFF_ROLES, SessionProvider } from "./features/auth/session.tsx";
import { GalleryEntryPage } from "./features/gallery/GalleryEntryPage.tsx";
import { GalleryPage } from "./features/gallery/GalleryPage.tsx";
import { HomePage } from "./features/home/HomePage.tsx";
import { StatusPage } from "./features/status/StatusPage.tsx";

const BlocksPage = lazy(() =>
  import("./features/blocks/BlocksPage.tsx").then((module) => ({ default: module.BlocksPage })),
);

// The panel of teachers and admins: its own chunk, students never download it
const TeacherPanel = lazy(() =>
  import("./features/teacher/TeacherPanel.tsx").then((module) => ({ default: module.TeacherPanel })),
);

const PythonPage = lazy(() =>
  import("./features/python/PythonPage.tsx").then((module) => ({ default: module.PythonPage })),
);

/** Every state of the account without a server: in development only, so no build carries it. */
const devRoutes: RouteObject[] = [];
if (import.meta.env.DEV) {
  const DesignPage = lazy(() =>
    import("./features/design/DesignPage.tsx").then((module) => ({ default: module.DesignPage })),
  );
  devRoutes.push({
    path: "/design",
    element: (
      <Suspense fallback={null}>
        <DesignPage />
      </Suspense>
    ),
  });
}

const panel = (
  <Suspense fallback={null}>
    <TeacherPanel />
  </Suspense>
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
      ...devRoutes,
      {
        element: <RequireSession />,
        children: [
          {
            path: "/account",
            element: <AccountLayout />,
            children: [
              { index: true, element: <OverviewPage /> },
              { path: "lessons", element: <LessonsPage /> },
              { path: "progress", element: <ProgressPage /> },
              { path: "payments", element: <PaymentsPage /> },
              { path: "settings", element: <SettingsPage /> },
              { path: "*", element: <Navigate to="/account" replace /> },
            ],
          },
          { path: "/gallery", element: <GalleryPage /> },
          { path: "/gallery/:entryId", element: <GalleryEntryPage /> },
          {
            // Every address below /teacher is guarded too: a student never reaches the panel
            path: "/teacher",
            element: <RequireRole roles={STAFF_ROLES} />,
            children: [
              { index: true, element: panel },
              { path: "*", element: panel },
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
