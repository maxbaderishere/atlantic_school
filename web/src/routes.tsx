// The pages of the app. Until phase 7 of docs/PLAN_react_migration.md they live under BASE (/next/),
// next to the old pages; the editors come in phases 4–6.
import type { RouteObject } from "react-router";

import { StatusPage } from "./features/status/StatusPage.tsx";

export const routes: RouteObject[] = [{ path: "*", element: <StatusPage /> }];
