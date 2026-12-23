// The lessons of the account: the coming ones and those that are over, with what each did to the
// balance.
import { useCallback } from "react";
import type { JSX } from "react";

import { splitLessons } from "../../core/account.ts";
import type { MyLesson } from "../../core/account.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { useAccount } from "./account-context.ts";
import { lessonCharge } from "./lesson-charge.ts";
import { loadable } from "./loadable.ts";
import type { LessonsViewProps } from "./views/contract.ts";
import { LessonsFrame, LessonsView } from "./views/LessonsView.tsx";
import { RemoteBlock } from "./views/RemoteBlock.tsx";

const DAYS_BACK = 60;
const DAYS_AHEAD = 30;
/** One page of the history: far more rows than the lessons of the period give. */
const HISTORY_ROWS = 100;

export function LessonsPage(): JSX.Element {
  const { text } = useLocale();
  const { session, api } = useAccount();
  const isStudent = session.user.role === "student";
  const load = useCallback(() => {
    const start = new Date();
    start.setDate(start.getDate() - DAYS_BACK);
    const end = new Date();
    end.setDate(end.getDate() + DAYS_AHEAD);
    return api.lessons(start, end);
  }, [api]);
  const lessons = loadable(useRemote(load));
  const loadHistory = useCallback(
    () => (isStudent ? api.history(undefined, HISTORY_ROWS) : Promise.resolve([])),
    [api, isStudent],
  );
  // The lessons do not wait for it: without the history they are shown without marks
  const history = useRemote(loadHistory).state;
  const entries = history.status === "ready" ? history.data : [];
  const words = { charged: text.lessonCharged, returned: text.lessonGivenBack };

  const split = (items: MyLesson[]): LessonsViewProps => {
    const { upcoming, past } = splitLessons(items, new Date());
    // A coming lesson too may be charged: the teacher can finish it before its time
    const mark = (lesson: MyLesson) => {
      const charge = lessonCharge(lesson, entries);
      return charge ? { ...lesson, charge: words[charge] } : lesson;
    };
    return { upcoming: upcoming.map(mark), past: past.map(mark) };
  };

  return (
    <LessonsFrame>
      <RemoteBlock data={lessons}>{(items) => <LessonsView {...split(items)} />}</RemoteBlock>
    </LessonsFrame>
  );
}
