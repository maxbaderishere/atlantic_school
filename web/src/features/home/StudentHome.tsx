// The home page of someone signed in: the nearest class with the week, the balance, the lesson to go on
// with and the last projects. Each block loads on its own, so one that fails leaves the others.
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Button } from "@astryxdesign/core/Button";
import { Grid, GridSpan } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Heading } from "@astryxdesign/core/Text";
import { ArrowRight } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type { JSX } from "react";

import { createAccountApi } from "../../core/account.ts";
import { authorizedFetch } from "../../core/auth.ts";
import { createProjectsApi } from "../../core/shared/projects-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { loadCourseData } from "../account/course-progress.ts";
import { loadable } from "../account/loadable.ts";
import { loadRecentProjects } from "../account/recent-projects.ts";
import { useClock } from "../account/use-clock.ts";
import { RemoteBlock } from "../account/views/RemoteBlock.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { AllProjectsDialog } from "./AllProjectsDialog.tsx";
import { BalanceSheet } from "./BalanceSheet.tsx";
import { LessonSheet } from "./LessonSheet.tsx";
import { NextClassSheet } from "./NextClassSheet.tsx";
import { ProjectRows } from "./ProjectRows.tsx";
import { SchoolSideNav } from "./SchoolNav.tsx";
import { Note } from "./Sheet.tsx";
import { longDay, weekStart } from "./home-data.ts";

const DAYS_AHEAD = 30;

export function StudentHome(): JSX.Element {
  const { locale, text } = useLocale();
  const session = useSignedIn();
  const api = useMemo(() => createAccountApi(session), [session]);
  const isStudent = session.user.role === "student";
  const now = useClock();
  const phone = useMediaQuery("(max-width: 48rem)");
  const rail = useMediaQuery("(max-width: 64rem)");
  const [hasProjects, setProjects] = useState(false);

  const loadLessons = useCallback(() => {
    const today = new Date();
    const end = new Date(today);
    end.setDate(end.getDate() + DAYS_AHEAD);
    return api.lessons(weekStart(today), end);
  }, [api]);
  const loadBalance = useCallback(
    () => (isStudent ? api.balance() : Promise.resolve(null)),
    [api, isStudent],
  );
  const loadCourses = useCallback(() => loadCourseData(session), [session]);
  const loadProjects = useCallback(
    () => loadRecentProjects(createProjectsApi(authorizedFetch(session))),
    [session],
  );
  const profile = useRemote(api.profile);
  const lessons = loadable(useRemote(loadLessons));
  const balance = loadable(useRemote(loadBalance));
  const courses = loadable(useRemote(loadCourses));
  const projects = loadable(useRemote(loadProjects));

  // Nothing until the name is known: the nick would turn into it before the eyes
  const fullName = profile.state.status === "ready" ? profile.state.data.name : null;
  const name = profile.state.status === "loading" ? null : fullName?.split(" ")[0] || session.user.mc_nick;

  const nextClassSheet = <NextClassSheet lessons={lessons} now={now} />;
  const lessonSheet = <LessonSheet courses={courses} />;
  // Lessons that are not counted get no block
  const hasBalance = isStudent && (balance.status !== "ready" || balance.data?.tracked === true);
  const balanceSheet = hasBalance ? <BalanceSheet balance={balance} /> : null;

  return (
    <LayoutContent padding={0} isScrollable={false}>
      <HStack gap={phone ? 0 : 5} height="100%" style={{ paddingInline: phone ? 0 : "var(--spacing-6)" }}>
        {phone ? null : (
          <VStack style={{ flexShrink: 0, paddingBlock: "var(--spacing-6)" }}>
            <SchoolSideNav isRail={rail} />
          </VStack>
        )}
        <VStack
          as="main"
          style={{
            flex: 1,
            minWidth: 0,
            overflowY: "auto",
            paddingInline: phone ? "var(--spacing-4)" : "var(--spacing-5)",
            paddingTop: "var(--spacing-8)",
            paddingBottom: "var(--spacing-6)",
          }}
        >
          <VStack gap={5} width="100%" maxWidth="86rem" style={{ marginInline: "auto" }}>
            <HStack justify="between" align="center" gap={3} wrap="wrap">
              <Heading
                level={1}
                style={{
                  fontSize: "clamp(1.8rem, 2.6vw, 2.25rem)",
                  lineHeight: 1.15,
                  minHeight: "1.15em",
                  fontWeight: 680,
                  letterSpacing: "-0.04em",
                }}
              >
                {name === null ? null : fillIn(text.homeHello, { name })}
              </Heading>
              <Note>{longDay(now, locale)}</Note>
            </HStack>
            {phone ? (
              <VStack gap={4}>
                {nextClassSheet}
                {lessonSheet}
                {balanceSheet}
              </VStack>
            ) : (
              <Grid columns={3} gap={4}>
                <GridSpan columns={balanceSheet ? 2 : 3} style={{ display: "grid" }}>
                  {nextClassSheet}
                </GridSpan>
                {balanceSheet}
                <GridSpan columns={3} style={{ display: "grid" }}>
                  {lessonSheet}
                </GridSpan>
              </Grid>
            )}
            <VStack gap={2} paddingInline={1}>
              <HStack justify="between" align="center" gap={2}>
                <Heading level={2} style={{ fontSize: "1.4rem", fontWeight: 680, letterSpacing: "-0.04em" }}>
                  {text.lastProjects}
                </Heading>
                <Button
                  label={text.homeAllProjects}
                  variant="ghost"
                  isIconOnly={phone}
                  icon={phone ? <Icon icon={ArrowRight} size="md" /> : undefined}
                  endContent={phone ? undefined : <Icon icon={ArrowRight} size="sm" color="secondary" />}
                  onClick={() => setProjects(true)}
                />
              </HStack>
              <RemoteBlock data={projects}>
                {(shown) => <ProjectRows projects={shown} now={now} isNarrow={phone} />}
              </RemoteBlock>
            </VStack>
          </VStack>
        </VStack>
      </HStack>
      {hasProjects ? <AllProjectsDialog close={() => setProjects(false)} /> : null}
    </LayoutContent>
  );
}
