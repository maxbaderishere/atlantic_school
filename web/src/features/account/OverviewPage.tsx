// The first section of the account: what comes next. Each block loads on its own, so one that fails
// leaves the others on the screen.
import { useCallback, useEffect, useState } from "react";
import type { JSX } from "react";
import { useNavigate } from "react-router";

import { splitLessons } from "../../core/account.ts";
import type { MyLesson } from "../../core/account.ts";
import { authorizedFetch } from "../../core/auth.ts";
import { createProjectsApi } from "../../core/shared/projects-api.ts";
import { formatSpan } from "../../core/shared/schedule-dates.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { useAccount } from "./account-context.ts";
import { courseStep, loadCourseData } from "./course-progress.ts";
import { loadable } from "./loadable.ts";
import { EDITORS, loadRecentProjects, rememberProject } from "./recent-projects.ts";
import { useBalance } from "./use-balance.ts";
import type { NextLesson, OverviewViewProps } from "./views/contract.ts";
import { OverviewView } from "./views/OverviewView.tsx";

const DAYS_AHEAD = 30;
const SOON_MS = 3_600_000;
const CLOCK_MS = 60_000;

function nextLesson(lessons: MyLesson[], now: Date, locale: string): NextLesson | null {
  const lesson = splitLessons(lessons, now).upcoming.find((item) => item.status === "planned");
  if (!lesson) {
    return null;
  }
  const start = new Date(lesson.starts_at);
  const day = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  const left = start.getTime() - now.getTime();
  return {
    group: lesson.group,
    teacher: lesson.teacher.name ?? lesson.teacher.mc_nick,
    when: `${day.format(start)} · ${formatSpan(start, new Date(lesson.ends_at))}`,
    state: left <= 0 ? "now" : left < SOON_MS ? "soon" : "later",
  };
}

/** The time, renewed every minute. */
function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function OverviewPage(): JSX.Element {
  const { locale } = useLocale();
  const { session, api } = useAccount();
  const navigate = useNavigate();
  const isStudent = session.user.role === "student";
  const now = useClock();

  const loadLessons = useCallback(() => {
    const end = new Date();
    end.setDate(end.getDate() + DAYS_AHEAD);
    return api.lessons(new Date(), end);
  }, [api]);
  const loadCourses = useCallback(() => loadCourseData(session), [session]);
  const loadProjects = useCallback(
    () => loadRecentProjects(createProjectsApi(authorizedFetch(session))),
    [session],
  );
  const lessons = loadable(useRemote(loadLessons));
  const courses = loadable(useRemote(loadCourses));
  const projects = loadable(useRemote(loadProjects));
  const balance = useBalance(isStudent ? api.balance : null);

  const next: OverviewViewProps["next"] =
    lessons.status === "ready" ? { status: "ready", data: nextLesson(lessons.data, now, locale) } : lessons;
  const course: OverviewViewProps["course"] =
    courses.status === "ready" ? { status: "ready", data: courseStep(courses.data, locale) } : courses;

  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
  const cards: OverviewViewProps["projects"] =
    projects.status === "ready"
      ? {
          status: "ready",
          data: projects.data.map((project) => ({
            id: project.id,
            name: project.name,
            details: `${EDITORS[project.language].name} · ${day.format(new Date(project.updated_at))}`,
            open: () => {
              rememberProject(session.user.id, project);
              void navigate(EDITORS[project.language].page);
            },
          })),
        }
      : projects;

  return (
    <OverviewView
      next={next}
      balance={balance}
      course={course}
      projects={cards}
      panelHref={isStudent ? null : "/teacher"}
    />
  );
}
