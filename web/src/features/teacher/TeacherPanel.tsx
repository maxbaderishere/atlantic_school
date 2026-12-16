// The teacher panel (/teacher/*): the frame with the tabs and the screen of each. One lazy chunk
// (routes.tsx), so students never download it. People is for admins only.
import type { JSX } from "react";
import { Navigate, Route, Routes } from "react-router";

import { ADMIN_ROLES, RequireRole } from "../auth/session.tsx";
import { GroupsPage } from "./GroupsPage.tsx";
import { PanelFrame } from "./PanelFrame.tsx";
import { PeoplePage } from "./PeoplePage.tsx";
import { SchedulePage } from "./schedule/SchedulePage.tsx";

export function TeacherPanel(): JSX.Element {
  return (
    <PanelFrame>
      <Routes>
        <Route index element={<SchedulePage />} />
        <Route path="groups" element={<GroupsPage />} />
        <Route element={<RequireRole roles={ADMIN_ROLES} />}>
          <Route path="people" element={<PeoplePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/teacher" replace />} />
      </Routes>
    </PanelFrame>
  );
}
