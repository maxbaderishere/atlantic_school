// The first section of the account: the nearest lesson and what is left on the balance.
import { useCallback } from "react";
import type { JSX } from "react";

import { splitLessons } from "../../core/account.ts";
import type { MyLesson } from "../../core/account.ts";
import { formatSpan } from "../../core/shared/schedule-dates.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { useAccount } from "./account-context.ts";
import { loadable } from "./loadable.ts";
import { useBalance } from "./use-balance.ts";
import type { Loadable, NextLesson } from "./views/contract.ts";
import { OverviewView } from "./views/OverviewView.tsx";

const DAYS_AHEAD = 30;
const SOON_MS = 3_600_000;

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

export function OverviewPage(): JSX.Element {
  const { locale } = useLocale();
  const { session, api } = useAccount();
  const isStudent = session.user.role === "student";
  const load = useCallback(() => {
    const end = new Date();
    end.setDate(end.getDate() + DAYS_AHEAD);
    return api.lessons(new Date(), end);
  }, [api]);
  const lessons = loadable(useRemote(load));
  const balance = useBalance(isStudent ? api.balance : null);
  const next: Loadable<NextLesson | null> =
    lessons.status === "ready"
      ? { status: "ready", data: nextLesson(lessons.data, new Date(), locale) }
      : lessons;

  return <OverviewView next={next} balance={balance} panelHref={isStudent ? null : "/teacher"} />;
}
