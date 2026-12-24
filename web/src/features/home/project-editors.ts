// The editors as the home page names them, and how a project opens in its own.
import { Blocks, CodeXml } from "lucide-react";
import { useCallback } from "react";
import type { ComponentType, SVGProps } from "react";
import { useNavigate } from "react-router";

import type { ProjectLanguage, ProjectSummary } from "../../core/shared/projects-api.ts";
import { EDITORS, rememberProject } from "../account/recent-projects.ts";
import { useSignedIn } from "../auth/session.tsx";

export const PROJECT_EDITORS: Readonly<
  Record<ProjectLanguage, { name: string; icon: ComponentType<SVGProps<SVGSVGElement>> }>
> = {
  mcconstructor: { name: "McConstructor", icon: Blocks },
  python: { name: "Python Minecraft", icon: CodeXml },
};

/** Opens a project in the editor of its language. */
export function useOpenProject(): (project: ProjectSummary) => void {
  const session = useSignedIn();
  const navigate = useNavigate();
  return useCallback(
    (project) => {
      rememberProject(session.user.id, project);
      void navigate(EDITORS[project.language].page);
    },
    [session, navigate],
  );
}
