// The API of the teacher panel: people, groups and lessons.
// Every request goes through the typed client; a failed one throws PanelApiError with the
// `data.code` of the answer and its extra data (the groups that hold a role).

import { createApiClient } from "../../api/client.ts";
import type { FetchWithAuth } from "../../api/client.ts";
import type { components } from "../../api/schema.ts";

type Schemas = components["schemas"];

export type Person = Schemas["Person"];
export type PersonRef = Schemas["PersonRef"];
export type Group = Schemas["Group"];
export type GroupCreate = Schemas["GroupCreate"];
export type GroupUpdate = Schemas["GroupUpdate"];
export type PersonUpdate = Schemas["PersonUpdate"];
export type Role = Person["role"];
export type Lesson = Schemas["Lesson"];
export type LessonStatus = Lesson["status"];
export type LessonCreate = Schemas["LessonCreate"];
export type LessonUpdate = Schemas["LessonUpdate"];
export type Repeat = Schemas["Repeat"];
export type FeedbackBody = Schemas["FeedbackBody"];
export type ScheduleConflict = Schemas["ScheduleConflictItem"];
export type Balance = Schemas["Balance"];
export type BalanceAdjustment = Schemas["BalanceAdjustment"];
/** One lesson, or this one and the following ones of its series. */
export type Scope = Schemas["CancelBody"]["scope"];

/** The range and the teacher a lesson list is asked for. */
export interface LessonQuery {
  /** ISO time, with a zone. */
  from: string;
  to: string;
  /** Only this teacher's lessons (an admin only). */
  teacherId?: number;
}

/** A request of the panel failed. */
export class PanelApiError extends Error {
  status: number;
  /** `data.code` of the answer; "network" when the server could not be reached. */
  code: string | null;
  /** `data` of the answer: the groups and the number of lessons of `role_in_use`. */
  data: Schemas["ErrorData"] | null;

  /**
   * @param status HTTP status, 0 when the server could not be reached.
   * @param code `data.code` of the answer, such as "group_name_taken".
   * @param message
   * @param data `data` of the answer.
   */
  constructor(
    status: number,
    code: string | null,
    message: string,
    data: Schemas["ErrorData"] | null = null,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

/** What openapi-fetch gives back for a request. */
interface Answer<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * The data of a successful answer; null on 204.
 * @throws {PanelApiError} The answer is not a success.
 */
async function unwrap<T>(request: Promise<Answer<unknown>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok) {
    const answer = error as Partial<Schemas["ErrorResult"]> | null | undefined;
    throw new PanelApiError(
      response.status,
      answer?.data?.code ?? null,
      answer?.error ?? `HTTP ${response.status}`,
      answer?.data ?? null,
    );
  }
  return (response.status === 204 ? null : data) as T;
}

/**
 * @param fetchWithAuth fetch that adds the access token (auth.ts authorizedFetch).
 */
export function createPanelApi(fetchWithAuth: FetchWithAuth) {
  const client = createApiClient(async (url, init) => {
    try {
      return await fetchWithAuth(url, init);
    } catch (err) {
      const message = (err as { message?: string } | null | undefined)?.message ?? String(err);
      throw new PanelApiError(0, "network", message);
    }
  });
  const group = (id: number) => ({ params: { path: { group_id: id } } });
  const person = (id: number) => ({ params: { path: { person_id: id } } });
  const lesson = (id: number) => ({ params: { path: { lesson_id: id } } });

  return {
    /** Admin only: every user, sorted by name or nick. */
    listPeople: () => unwrap<Person[]>(client.GET("/api/people")),
    /** Admin only. A name is trimmed by the server; null clears it. */
    updatePerson: (id: number, changes: PersonUpdate) =>
      unwrap<Person>(client.PATCH("/api/people/{person_id}", { ...person(id), body: changes })),
    /** Admin only: the lessons a student has left. */
    balanceOf: (id: number) => unwrap<Balance>(client.GET("/api/people/{person_id}/balance", person(id))),
    /** Admin only: adds or takes lessons by hand and gives back the new balance. */
    adjustBalance: (id: number, body: BalanceAdjustment) =>
      unwrap<Balance>(client.POST("/api/people/{person_id}/balance", { ...person(id), body })),
    /** A teacher gets own groups, an admin all of them. */
    listGroups: () => unwrap<Group[]>(client.GET("/api/groups")),
    createGroup: (body: GroupCreate) => unwrap<Group>(client.POST("/api/groups", { body })),
    /** `member_ids` replaces the whole list of students. */
    updateGroup: (id: number, changes: GroupUpdate) =>
      unwrap<Group>(client.PATCH("/api/groups/{group_id}", { ...group(id), body: changes })),
    deleteGroup: (id: number) => unwrap<null>(client.DELETE("/api/groups/{group_id}", group(id))),
    /** The lessons that overlap the range (at most 100 days): a teacher's own, an admin's all. */
    listLessons: ({ from, to, teacherId }: LessonQuery) =>
      unwrap<Lesson[]>(
        client.GET("/api/lessons", { params: { query: { from, to, teacher_id: teacherId } } }),
      ),
    /** One lesson, or the whole series when `repeat` is given. */
    createLessons: (body: LessonCreate) => unwrap<Lesson[]>(client.POST("/api/lessons", { body })),
    /** Moves a planned lesson (both ends) and/or names a substitute (admin). */
    updateLesson: (id: number, changes: LessonUpdate) =>
      unwrap<Lesson>(client.PATCH("/api/lessons/{lesson_id}", { ...lesson(id), body: changes })),
    /** The lessons that changed. */
    cancelLesson: (id: number, scope: Scope) =>
      unwrap<Lesson[]>(client.POST("/api/lessons/{lesson_id}/cancel", { ...lesson(id), body: { scope } })),
    conductLesson: (id: number) =>
      unwrap<Lesson>(client.POST("/api/lessons/{lesson_id}/conduct", lesson(id))),
    /** The texts replace what was saved before. */
    saveFeedback: (id: number, body: FeedbackBody) =>
      unwrap<Lesson>(client.PUT("/api/lessons/{lesson_id}/feedback", { ...lesson(id), body })),
    /** The whole list of those who missed a conducted lesson; everyone else was there. */
    markAttendance: (id: number, absentIds: number[]) =>
      unwrap<Lesson>(
        client.PUT("/api/lessons/{lesson_id}/attendance", { ...lesson(id), body: { absent_ids: absentIds } }),
      ),
    /** Admin only. */
    deleteLesson: (id: number, scope: Scope) =>
      unwrap<null>(
        client.DELETE("/api/lessons/{lesson_id}", { params: { path: { lesson_id: id }, query: { scope } } }),
      ),
  };
}

export type PanelApi = ReturnType<typeof createPanelApi>;

/** What the screens call a person: the name, or the Minecraft nick while there is none. */
export function personLabel(person: Pick<PersonRef, "name" | "mc_nick">): string {
  return person.name ?? person.mc_nick;
}
