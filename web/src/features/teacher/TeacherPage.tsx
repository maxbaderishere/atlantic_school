// The teacher panel (/teacher): a placeholder for the schedule, the lessons and the tasks
// (docs/PLAN.md, 2.6). The server has no roles yet, so every signed-in user can open it; the real
// panel must be for teachers only.
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Icon } from "@astryxdesign/core/Icon";
import { AcademicCapIcon } from "@heroicons/react/24/outline";
import { useEffect } from "react";
import type { JSX } from "react";

import { useText } from "../../shared/i18n.tsx";

export function TeacherPage(): JSX.Element {
  const text = useText();

  useEffect(() => {
    document.title = text.titleTeacher;
  }, [text]);

  return (
    <Center role="main" axis="both" padding={6} style={{ minHeight: "100%" }}>
      <EmptyState
        headingLevel={1}
        icon={<Icon icon={AcademicCapIcon} color="accent" size="lg" />}
        title={text.teacherPanel}
        description={text.teacherSoon}
        actions={<Button label={text.statusBackHome} href="/" variant="secondary" />}
      />
    </Center>
  );
}
