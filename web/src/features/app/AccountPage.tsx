import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import {
  CalendarDaysIcon,
  CubeIcon,
  LockClosedIcon,
  PencilSquareIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import { List, ListItem } from "@astryxdesign/core/List";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { JSX } from "react";

import { avatars } from "../../components/avatars.ts";
import { createAccountApi } from "../../core/account.ts";
import type { MyLesson } from "../../core/account.ts";
import { formatSpan, formatTime, localDateKey } from "../../core/shared/schedule-dates.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useSession, useSignedIn } from "../auth/session.tsx";
import { RemoteView } from "../teacher/RemoteView.tsx";
import { statusLabel } from "../teacher/schedule/lesson-status.ts";
import { useRemote } from "../teacher/use-remote.ts";
import { AvatarPicker } from "./AvatarPicker.tsx";
import coast from "./coast.webp";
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
  const { updateAvatar } = useSession();
  const [choosing, setChoosing] = useState(false);
  const compact = useMediaQuery("(max-width: 46rem)");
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

  const current =
    (profile.state.status === "ready" ? profile.state.data.avatar : null) ?? session.user.avatar ?? "student";
  const avatar = avatars[current] ?? avatars.student;
  const titleStyle = {
    fontSize: "clamp(1.2rem,2vw,1.45rem)",
    fontWeight: 750,
    letterSpacing: "-0.035em",
    lineHeight: 1.2,
  };

  return (
    <LayoutContent role="main" padding={0}>
      <VStack align="center" paddingInline={compact ? 3 : 6} paddingBlock={6}>
        <VStack gap={5} width="100%" maxWidth="69rem">
          <Heading
            level={1}
            style={{
              fontSize: "clamp(1.75rem,3.1vw,2.5rem)",
              lineHeight: 1.15,
              fontWeight: 810,
              letterSpacing: "-0.045em",
            }}
          >
            {text.accountTitle}
          </Heading>
          <VStack
            style={{
              overflow: "hidden",
              borderRadius: "var(--radius-chat)",
              backgroundColor: "var(--color-background-surface)",
              boxShadow: "var(--shadow-low)",
            }}
          >
            <HStack
              aria-hidden="true"
              style={{
                height: "clamp(8rem,18vh,13rem)",
                backgroundImage: `url(${coast})`,
                backgroundSize: "cover",
                backgroundPosition: "75% 55%",
              }}
            />
            <RemoteView state={profile.state} reload={profile.reload}>
              {(user) => (
                <HStack align="center" gap={compact ? 3 : 6} padding={compact ? 4 : 6} wrap="wrap">
                  <HStack
                    align="center"
                    justify="center"
                    style={{
                      position: "relative",
                      marginTop: compact ? "-3rem" : "-4.5rem",
                      backgroundColor: "var(--color-background-blue)",
                      border: "0.35rem solid var(--color-background-surface)",
                      width: compact ? "5rem" : "8.5rem",
                      aspectRatio: "1",
                      borderRadius: "var(--radius-full)",
                      boxShadow: "var(--shadow-low)",
                    }}
                  >
                    <img
                      src={avatar.src}
                      alt={text[avatar.label]}
                      style={{ width: "84%", aspectRatio: "1", objectFit: "contain" }}
                    />
                  </HStack>
                  <VStack gap={2} style={{ flex: "1 1 12rem", minWidth: 0 }}>
                    <HStack align="center" gap={3} wrap="wrap">
                      <Heading
                        level={2}
                        style={{
                          ...titleStyle,
                          fontSize: "clamp(1.3rem,2.3vw,1.85rem)",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {user.name ?? user.mc_nick}
                      </Heading>
                      <HStack
                        paddingInline={3}
                        paddingBlock={1}
                        style={{
                          borderRadius: "var(--radius-full)",
                          backgroundColor: "var(--color-background-green)",
                        }}
                      >
                        <Text weight="semibold" type="supporting" color="accent">
                          {
                            { student: text.roleStudent, teacher: text.roleTeacher, admin: text.roleAdmin }[
                              user.role
                            ]
                          }
                        </Text>
                      </HStack>
                    </HStack>
                    <HStack align="center" gap={compact ? 2 : 5} wrap="wrap">
                      <HStack align="center" gap={1.5} wrap="wrap">
                        <Icon icon={CubeIcon} color="accent" size="sm" />
                        <Text color="secondary">{text.mcNick}</Text>
                        <Text weight="semibold">{user.mc_nick}</Text>
                      </HStack>
                      <HStack align="center" gap={1.5} wrap="wrap">
                        <Icon icon={UserIcon} color="secondary" size="sm" />
                        <Text color="secondary">{text.username}</Text>
                        <Text weight="semibold" style={{ overflowWrap: "anywhere" }}>
                          {user.username}
                        </Text>
                      </HStack>
                    </HStack>
                  </VStack>
                  <Button
                    variant="studio"
                    size="lg"
                    width={compact ? "100%" : undefined}
                    label={text.avatarChange}
                    icon={<Icon icon={PencilSquareIcon} size="sm" />}
                    onClick={() => setChoosing(true)}
                  />
                </HStack>
              )}
            </RemoteView>
          </VStack>
          <Grid columns={compact ? 1 : 2} width="100%" gap={5} align="stretch">
            <Card padding={compact ? 4 : 6} elevation="low">
              <VStack gap={4} height="100%">
                <HStack align="center" gap={3}>
                  <HStack
                    padding={2}
                    style={{
                      backgroundColor: "var(--color-background-green)",
                      borderRadius: "var(--radius-element)",
                    }}
                  >
                    <Icon icon={CalendarDaysIcon} color="accent" size="lg" />
                  </HStack>
                  <VStack gap={1}>
                    <Heading level={2} style={titleStyle}>
                      {text.accountLessons}
                    </Heading>
                    <Text type="supporting" color="secondary">
                      {text.accountLessonsPeriod}
                    </Text>
                  </VStack>
                </HStack>
                <RemoteView state={lessons.state} reload={lessons.reload}>
                  {(items) =>
                    items.length === 0 ? (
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
                        {items.map((lesson) => {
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
                                    {lesson.teacher.name ?? lesson.teacher.mc_nick} ·{" "}
                                    {statusLabel(lesson.status, text)}
                                  </Text>
                                </VStack>
                              }
                            />
                          );
                        })}
                      </List>
                    )
                  }
                </RemoteView>
              </VStack>
            </Card>
            <Card padding={compact ? 4 : 6} elevation="low">
              <VStack gap={4}>
                <HStack gap={3} align="center">
                  <HStack
                    padding={2}
                    style={{
                      backgroundColor: "var(--color-background-purple)",
                      borderRadius: "var(--radius-element)",
                    }}
                  >
                    <Icon icon={LockClosedIcon} size="lg" color="purple" />
                  </HStack>
                  <Heading level={2} style={titleStyle}>
                    {text.accountChangePassword}
                  </Heading>
                </HStack>
                <ChangePasswordForm changePassword={api.changePassword} />
              </VStack>
            </Card>
          </Grid>
        </VStack>
      </VStack>
      {choosing && (
        <AvatarPicker
          current={current}
          close={() => setChoosing(false)}
          save={async (choice) => {
            const saved = await api.saveAvatar(choice);
            profile.update((user) => ({ ...user, avatar: saved }));
            updateAvatar(session, saved);
          }}
        />
      )}
    </LayoutContent>
  );
}
