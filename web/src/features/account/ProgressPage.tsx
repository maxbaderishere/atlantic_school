// The courses of the account: how far the student is in each.
import { useCallback } from "react";
import type { JSX } from "react";

import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { useAccount } from "./account-context.ts";
import { courseList, loadCourseData } from "./course-progress.ts";
import { loadable } from "./loadable.ts";
import { ProgressView } from "./views/ProgressView.tsx";

export function ProgressPage(): JSX.Element {
  const { locale } = useLocale();
  const { session } = useAccount();
  const load = useCallback(() => loadCourseData(session), [session]);
  const data = loadable(useRemote(load));

  return (
    <ProgressView
      courses={data.status === "ready" ? { status: "ready", data: courseList(data.data, locale) } : data}
    />
  );
}
