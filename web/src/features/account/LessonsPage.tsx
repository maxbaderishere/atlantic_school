// The lessons of the account: the coming ones and those that are over.
import { useCallback } from "react";
import type { JSX } from "react";

import { splitLessons } from "../../core/account.ts";
import { useRemote } from "../teacher/use-remote.ts";
import { useAccount } from "./account-context.ts";
import { loadable } from "./loadable.ts";
import { LessonsFrame, LessonsView } from "./views/LessonsView.tsx";
import { RemoteBlock } from "./views/RemoteBlock.tsx";

const DAYS_BACK = 60;
const DAYS_AHEAD = 30;

export function LessonsPage(): JSX.Element {
  const { api } = useAccount();
  const load = useCallback(() => {
    const start = new Date();
    start.setDate(start.getDate() - DAYS_BACK);
    const end = new Date();
    end.setDate(end.getDate() + DAYS_AHEAD);
    return api.lessons(start, end);
  }, [api]);
  const lessons = loadable(useRemote(load));

  return (
    <LessonsFrame>
      <RemoteBlock data={lessons}>
        {(items) => <LessonsView {...splitLessons(items, new Date())} />}
      </RemoteBlock>
    </LessonsFrame>
  );
}
