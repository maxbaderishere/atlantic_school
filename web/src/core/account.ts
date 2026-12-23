import { createApiClient } from "../api/client.ts";
import type { components } from "../api/schema.ts";
import { authorizedFetch, retryAfterMinutes } from "./auth.ts";
import type { Session } from "./auth.ts";
import { rangeQuery } from "./shared/schedule-dates.ts";
import { fillIn } from "./shared/ui-text.ts";
import type { UiText } from "./shared/ui-text.ts";

export type AvatarId = components["schemas"]["AvatarChoice"]["avatar"];
export type MyLesson = components["schemas"]["MyLesson"];
export type Balance = components["schemas"]["Balance"];
export type LessonKind = components["schemas"]["BalanceAdjustment"]["lesson_kind"];

/**
 * One request for callers that ask while it is still on its way (StrictMode runs effects twice);
 * once it is answered, the next call asks again.
 */
export function shareInFlight<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () =>
    (pending ??= load().finally(() => {
      pending = null;
    }));
}

/** Lessons that are not over, as they came; lessons that are over, the newest first. */
export function splitLessons(lessons: MyLesson[], now: Date): { upcoming: MyLesson[]; past: MyLesson[] } {
  const over = (lesson: MyLesson): boolean => new Date(lesson.ends_at) <= now;
  return {
    upcoming: lessons.filter((lesson) => !over(lesson)),
    past: lessons.filter(over).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)),
  };
}

function read<T>({ data, response }: { data?: T; response: Response }): T {
  if (!response.ok || data === undefined) {
    throw new Error(`HTTP ${response.status}`);
  }
  return data;
}

export function createAccountApi(session: Session) {
  const client = createApiClient(authorizedFetch(session));
  return {
    profile: async () => read(await client.GET("/api/auth/me")),
    saveAvatar: async (avatar: AvatarId) =>
      read(await client.PUT("/api/auth/avatar", { body: { avatar } })).avatar,
    lessons: async (from: Date, to: Date) =>
      read(await client.GET("/api/my/lessons", { params: { query: rangeQuery(from, to) } })),
    balance: async () => read(await client.GET("/api/my/balance")),
    changePassword: async (current: string, password: string, text: UiText): Promise<string | null> => {
      const { data, error, response } = await client.POST("/api/auth/password", {
        body: { current_password: current, new_password: password },
      });
      if (response.ok && data) {
        session.accessToken = data.access_token;
        return null;
      }
      if (response.status === 400 && error?.data?.code === "wrong_password") {
        return text.accountWrongPassword;
      }
      if (response.status === 429) {
        return fillIn(text.tooManyAttempts, { minutes: retryAfterMinutes(response) });
      }
      if (response.status === 422) {
        return text.badPassword;
      }
      return text.accountPasswordFailed;
    },
  };
}
