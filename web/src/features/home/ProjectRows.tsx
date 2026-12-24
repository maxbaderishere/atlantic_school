// The last projects: a row opens its project in the editor of its language.
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ChevronRight } from "lucide-react";
import type { JSX } from "react";

import type { ProjectSummary } from "../../core/shared/projects-api.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { changedOn } from "./home-data.ts";
import { PROJECT_EDITORS, useOpenProject } from "./project-editors.ts";

export function ProjectRows({
  projects,
  now,
  isNarrow,
}: {
  projects: ProjectSummary[];
  now: Date;
  isNarrow: boolean;
}): JSX.Element {
  const { locale, text } = useLocale();
  const openProject = useOpenProject();
  if (projects.length === 0) {
    return <Text color="secondary">{text.noProjectsYet}</Text>;
  }
  return (
    <List edge="flush" hasDividers>
      {projects.map((project) => {
        const editor = PROJECT_EDITORS[project.language];
        return (
          <ListItem
            key={project.id}
            label={
              <Text size="lg" weight="semibold">
                {project.name}
              </Text>
            }
            description={isNarrow ? editor.name : undefined}
            startContent={
              <VStack
                align="center"
                justify="center"
                style={{
                  width: "2.5rem",
                  height: "2.5rem",
                  marginInlineEnd: "var(--spacing-2)",
                  borderRadius: "var(--radius-element)",
                  backgroundColor: "var(--color-background-muted)",
                }}
              >
                <Icon icon={editor.icon} size="md" />
              </VStack>
            }
            endContent={
              <HStack gap={4} align="center">
                {isNarrow ? null : (
                  <Text color="secondary" style={{ fontSize: "1rem", width: "clamp(9rem, 22vw, 18rem)" }}>
                    {editor.name}
                  </Text>
                )}
                <Text
                  color="secondary"
                  justify="end"
                  style={isNarrow ? undefined : { fontSize: "1rem", minWidth: "8rem" }}
                >
                  {changedOn(project.updated_at, now, locale)}
                </Text>
                <Icon icon={ChevronRight} size="sm" color="secondary" />
              </HStack>
            }
            onClick={() => openProject(project)}
          />
        );
      })}
    </List>
  );
}
