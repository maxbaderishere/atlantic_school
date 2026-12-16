import { Divider } from "@astryxdesign/core/Divider";
import { Layout, LayoutContent, LayoutHeader, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useCallback, useEffect, useMemo } from "react";
import type { JSX } from "react";

import { createAccountApi } from "../../core/account.ts";
import type { MyLesson } from "../../core/account.ts";
import { formatSpan, formatTime, localDateKey } from "../../core/shared/schedule-dates.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { RemoteView } from "../teacher/RemoteView.tsx";
import { statusLabel } from "../teacher/schedule/lesson-status.ts";
import { useRemote } from "../teacher/use-remote.ts";
import { ChangePasswordForm } from "./ChangePasswordForm.tsx";

const LESSON_WINDOW_DAYS = 30;

function lessonTime(lesson: MyLesson, day: Intl.DateTimeFormat): string {
  const start = new Date(lesson.starts_at);
  const end = new Date(lesson.ends_at);
  if (localDateKey(start) === localDateKey(end)) {
    return `${day.format(start)} · ${formatSpan(start, end)}`;
  }
  return `${day.format(start)}, ${formatTime(start)} – ${day.format(end)}, ${formatTime(end)}`;
}

export function AccountPage(): JSX.Element {
  const { locale, text } = useLocale();
  const session = useSignedIn();
  const api = useMemo(() => createAccountApi(session), [session]);
  const profile = useRemote(api.profile);
  const loadLessons = useCallback(() => {
    const now = new Date();
    const end = new Date(now);
    end.setDate(end.getDate() + LESSON_WINDOW_DAYS);
    return api.lessons(now, end);
  }, [api]);
  const lessons = useRemote(loadLessons);
  const day = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long" }),
    [locale],
  );

  useEffect(() => {
    document.title = `${text.accountTitle} — Atlantic School`;
  }, [text.accountTitle]);

  return (
    <Layout
      height="fill"
      contentWidth={960}
      header={
        <LayoutHeader hasDivider>
          <Heading level={1}>{text.accountTitle}</Heading>
        </LayoutHeader>
      }
      content={
        <LayoutContent role="main" padding={4}>
          <VStack gap={4}>
            <VStack gap={1}>
              <Heading level={3} accessibilityLevel={2}>
                {text.accountProfile}
              </Heading>
              <RemoteView state={profile.state} reload={profile.reload}>
                {(user) => (
                  <List edge="flush" hasDividers>
                    <ListItem label={text.peopleNameLabel} description={user.name ?? text.accountNoName} />
                    <ListItem label={text.username} description={user.username} />
                    <ListItem label={text.mcNick} description={user.mc_nick} />
                    <ListItem
                      label={text.peopleRole}
                      description={
                        { student: text.roleStudent, teacher: text.roleTeacher, admin: text.roleAdmin }[
                          user.role
                        ]
                      }
                    />
                  </List>
                )}
              </RemoteView>
            </VStack>

            <Divider />

            <VStack gap={1}>
              <Heading level={3} accessibilityLevel={2}>
                {text.accountLessons}
              </Heading>
              <Text color="secondary">{text.accountLessonsPeriod}</Text>
              <RemoteView state={lessons.state} reload={lessons.reload}>
                {(items) =>
                  items.length === 0 ? (
                    <Text color="secondary">{text.accountNoLessons}</Text>
                  ) : (
                    <List edge="flush" hasDividers>
                      {items.map((lesson) => (
                        <ListItem
                          key={lesson.id}
                          label={lesson.group}
                          description={
                            <VStack gap={1}>
                              <Text type="supporting">{lessonTime(lesson, day)}</Text>
                              <Text type="supporting">
                                {lesson.teacher.name ?? lesson.teacher.mc_nick} ·{" "}
                                {statusLabel(lesson.status, text)}
                              </Text>
                            </VStack>
                          }
                        />
                      ))}
                    </List>
                  )
                }
              </RemoteView>
            </VStack>

            <Divider />

            <VStack gap={4} maxWidth="40rem">
              <Heading level={3} accessibilityLevel={2}>
                {text.accountChangePassword}
              </Heading>
              <ChangePasswordForm changePassword={api.changePassword} />
            </VStack>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
