// The nearest class and this week: today is filled, a day with a class has a dot.
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import type { JSX } from "react";

import type { MyLesson } from "../../core/account.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import type { Loadable } from "../account/views/contract.ts";
import { RemoteBlock } from "../account/views/RemoteBlock.tsx";
import { nextClass, thisWeek } from "./home-data.ts";
import type { NextClass, WeekDay } from "./home-data.ts";
import { Note, Sheet, SheetTitle } from "../../components/Sheet.tsx";

export function NextClassSheet({ lessons, now }: { lessons: Loadable<MyLesson[]>; now: Date }): JSX.Element {
  const { locale, text } = useLocale();
  return (
    <Sheet>
      <VStack gap={3}>
        <HStack justify="between" align="center" gap={2}>
          <SheetTitle icon={CalendarDays}>{text.nextLesson}</SheetTitle>
          <Button
            label={text.homeSchedule}
            variant="ghost"
            size="sm"
            href="/account/lessons"
            endContent={<Icon icon={ArrowUpRight} size="sm" color="secondary" />}
          />
        </HStack>
        <RemoteBlock data={lessons}>
          {(all) => (
            <VStack gap={4}>
              <Nearest lesson={nextClass(all, now, locale)} />
              <Divider />
              <HStack justify="between">
                {thisWeek(all, now, locale).map((day) => (
                  <Day key={day.key} day={day} />
                ))}
              </HStack>
            </VStack>
          )}
        </RemoteBlock>
      </VStack>
    </Sheet>
  );
}

function Nearest({ lesson }: { lesson: NextClass | null }): JSX.Element {
  const { text } = useLocale();
  if (!lesson) {
    return <Note>{text.accountNoLessons}</Note>;
  }
  return (
    <VStack gap={1}>
      <Text
        as="p"
        style={{
          fontSize: "clamp(1.5rem, 2.7vw, 2.375rem)",
          lineHeight: 1.2,
          fontWeight: 670,
          letterSpacing: "-0.04em",
        }}
      >
        {lesson.when}
      </Text>
      <Note>
        {fillIn(text.homeGroup, { group: lesson.group })} •{" "}
        {fillIn(text.homeTeacher, { name: lesson.teacher })}
      </Note>
      {lesson.state === "later" ? null : (
        <Text weight="semibold" color="accent">
          {lesson.state === "soon" ? text.nextLessonSoon : text.nextLessonNow}
        </Text>
      )}
    </VStack>
  );
}

function Day({ day }: { day: WeekDay }): JSX.Element {
  const { text } = useLocale();
  return (
    <VStack
      align="center"
      gap={1}
      aria-current={day.isToday ? "date" : undefined}
      style={{ flex: 1, minWidth: 0 }}
    >
      <Text type="supporting" color="secondary">
        {day.name}
      </Text>
      <VStack
        align="center"
        justify="center"
        style={{
          width: "2.125rem",
          height: "2.125rem",
          borderRadius: "var(--radius-full)",
          color: day.isToday ? "var(--color-on-accent)" : "var(--color-text-primary)",
          backgroundColor: day.isToday ? "var(--color-accent)" : undefined,
        }}
      >
        <Text color="inherit" size="lg" weight="bold" hasTabularNumbers>
          {day.number}
        </Text>
      </VStack>
      <VStack
        style={{
          width: "0.35rem",
          height: "0.35rem",
          borderRadius: "var(--radius-full)",
          backgroundColor: day.hasClass ? "var(--color-accent)" : undefined,
        }}
      >
        {day.hasClass ? <VisuallyHidden>{text.homeClassDay}</VisuallyHidden> : null}
      </VStack>
    </VStack>
  );
}
