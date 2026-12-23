// The student's lessons in the account: the coming ones, then the past ones with what was done.
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import { HStack } from "@astryxdesign/core/HStack";
import { useMemo } from "react";
import type { JSX, ReactNode } from "react";

import type { MyLesson } from "../../../core/account.ts";
import { formatSpan, formatTime, localDateKey } from "../../../core/shared/schedule-dates.ts";
import { useLocale } from "../../../shared/i18n.tsx";
import { statusLabel } from "../../teacher/schedule/lesson-status.ts";
import type { LessonsViewProps, PastLesson } from "./contract.ts";

function lessonTime(lesson: MyLesson, day: Intl.DateTimeFormat): string {
  const start = new Date(lesson.starts_at);
  const end = new Date(lesson.ends_at);
  if (localDateKey(start) === localDateKey(end)) {
    return `${day.format(start)} · ${formatSpan(start, end)}`;
  }
  return `${day.format(start)}, ${formatTime(start)} – ${day.format(end)}, ${formatTime(end)}`;
}

/** The block the lessons are shown in, whether they are loaded or not. */
export function LessonsFrame({ children }: { children: ReactNode }): JSX.Element {
  const { text } = useLocale();
  return (
    <Card padding={4} elevation="low">
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={2}>{text.accountLessons}</Heading>
          <Text type="supporting" color="secondary">
            {text.accountLessonsPeriod}
          </Text>
        </VStack>
        {children}
      </VStack>
    </Card>
  );
}

export function LessonsView({ upcoming, past }: LessonsViewProps): JSX.Element {
  const { locale, text } = useLocale();
  const day = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long" }),
    [locale],
  );

  const row = (lesson: PastLesson): JSX.Element => {
    const start = new Date(lesson.starts_at);
    return (
      <ListItem
        key={lesson.id}
        label={lesson.group}
        startContent={
          <VStack
            align="center"
            justify="center"
            width="3.5rem"
            height="3.5rem"
            style={{
              borderRadius: "var(--radius-container)",
              backgroundColor: "var(--color-background-body)",
            }}
          >
            <Text weight="bold" style={{ fontSize: "1.25rem" }}>
              {start.getDate()}
            </Text>
            <Text type="supporting" color="secondary">
              {start.toLocaleDateString(locale, { weekday: "short" })}
            </Text>
          </VStack>
        }
        description={
          <VStack gap={1}>
            <Text>{lessonTime(lesson, day)}</Text>
            <Text type="supporting" color="secondary">
              {lesson.teacher.name ?? lesson.teacher.mc_nick} · {statusLabel(lesson.status, text)}
            </Text>
            {lesson.charge ? (
              <Text type="supporting" color="secondary">
                {lesson.charge}
              </Text>
            ) : null}
            {lesson.feedback ? (
              <VStack gap={0.5}>
                <Text type="supporting" weight="semibold">
                  {text.accountLessonDone}
                </Text>
                {/* The teacher's text is a text: line breaks stay, markup is not read */}
                <Text style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{lesson.feedback}</Text>
              </VStack>
            ) : null}
          </VStack>
        }
      />
    );
  };

  return (
    <VStack gap={4} style={{ flex: 1 }}>
      {upcoming.length === 0 ? (
        <VStack align="center" justify="center" paddingBlock={8} gap={4} style={{ flex: 1 }}>
          <HStack
            padding={5}
            style={{
              borderRadius: "var(--radius-full)",
              backgroundColor: "var(--color-background-green)",
            }}
          >
            <CalendarDaysIcon
              aria-hidden="true"
              style={{ color: "var(--color-icon-accent)", width: "3rem" }}
            />
          </HStack>
          <Text color="secondary" justify="center">
            {text.accountNoLessons}
          </Text>
        </VStack>
      ) : (
        <List edge="flush" hasDividers>
          {upcoming.map(row)}
        </List>
      )}
      {past.length > 0 ? (
        <VStack gap={2}>
          <Heading level={3}>{text.accountPastLessons}</Heading>
          <List edge="flush" hasDividers>
            {past.map(row)}
          </List>
        </VStack>
      ) : null}
    </VStack>
  );
}
