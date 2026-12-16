// The schedule tab until the calendar comes.
import { Center } from "@astryxdesign/core/Center";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Icon } from "@astryxdesign/core/Icon";
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import type { JSX } from "react";

import { useText } from "../../shared/i18n.tsx";

export function SchedulePlaceholder(): JSX.Element {
  const text = useText();
  return (
    <Center padding={6}>
      <EmptyState
        headingLevel={2}
        icon={<Icon icon={CalendarDaysIcon} color="accent" size="lg" />}
        title={text.tabSchedule}
        description={text.teacherSoon}
      />
    </Center>
  );
}
