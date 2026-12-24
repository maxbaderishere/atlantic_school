// "My projects" of the home page: the projects of both editors. A chosen one opens in its editor, which
// also renames and deletes them (components/ProjectsDialog.tsx).
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback } from "react";
import type { JSX } from "react";

import { authorizedFetch } from "../../core/auth.ts";
import { createProjectsApi } from "../../core/shared/projects-api.ts";
import { formatDay } from "../../core/shared/schedule-dates.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { loadable } from "../account/loadable.ts";
import { loadAllProjects } from "../account/recent-projects.ts";
import { RemoteBlock } from "../account/views/RemoteBlock.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { PROJECT_EDITORS, useOpenProject } from "./project-editors.ts";

export function AllProjectsDialog({ close }: { close: () => void }): JSX.Element {
  const { text } = useLocale();
  return (
    <Dialog isOpen onOpenChange={close} width={560}>
      <DialogHeader title={text.myProjects} onOpenChange={close} />
      <VStack padding={4}>
        <AllProjects />
      </VStack>
    </Dialog>
  );
}

function AllProjects(): JSX.Element {
  const { locale, text } = useLocale();
  const session = useSignedIn();
  const openProject = useOpenProject();
  const load = useCallback(() => loadAllProjects(createProjectsApi(authorizedFetch(session))), [session]);
  const projects = loadable(useRemote(load));

  return (
    <RemoteBlock data={projects}>
      {(all) =>
        all.length === 0 ? (
          <Text color="secondary">{text.noProjectsYet}</Text>
        ) : (
          <List hasDividers>
            {all.map((project) => (
              <ListItem
                key={project.id}
                label={project.name}
                description={`${PROJECT_EDITORS[project.language].name} · ${formatDay(new Date(project.updated_at), locale)}`}
                startContent={
                  <Icon icon={PROJECT_EDITORS[project.language].icon} size="md" color="secondary" />
                }
                onClick={() => openProject(project)}
              />
            ))}
          </List>
        )
      }
    </RemoteBlock>
  );
}
