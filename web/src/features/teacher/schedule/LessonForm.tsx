// The form of a lesson: a new one (a group, the time, a repetition, a substitute for an admin), a
// move (the time) or a substitution (the teacher). The times are the wall clock of the browser's zone;
// they go to the server as aware times.
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { DateInput } from "@astryxdesign/core/DateInput";
import type { DateInputProps } from "@astryxdesign/core/DateInput";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { FormEvent, JSX } from "react";

import { personLabel } from "../../../core/shared/panel-api.ts";
import type { Group, Lesson, LessonCreate, Person } from "../../../core/shared/panel-api.ts";
import {
  addHours,
  apiWeekday,
  browserZone,
  defaultUntil,
  fromLocalInput,
  localDateKey,
  toLocalInput,
} from "../../../core/shared/schedule-dates.ts";
import type { UiText } from "../../../core/shared/ui-text.ts";
import { useLocale } from "../../../shared/i18n.tsx";
import { usePanelApi } from "../use-panel-api.ts";
import { describeLessonProblem } from "./lesson-errors.ts";
import type { LessonProblem } from "./lesson-errors.ts";
import { ProblemBanner } from "./ProblemBanner.tsx";

export type FormMode =
  { kind: "create"; start: Date } | { kind: "move"; lesson: Lesson } | { kind: "substitute"; lesson: Lesson };

export interface LessonFormProps {
  mode: FormMode;
  /** The groups to pick from: a teacher's own, or all of them for an admin. */
  groups: Group[];
  /** Teachers and admins a lesson can be given to; null for a teacher, who has no substitute. */
  teachers: Person[] | null;
  onClose: () => void;
  /** The server took the form; `lessons` is what it answered. */
  onSaved: (lessons: Lesson[]) => void;
  /** The lesson was changed or removed meanwhile: the form closes and the page reloads. */
  onStale: (problem: LessonProblem) => void;
}

type ISODateString = NonNullable<DateInputProps["value"]>;

const WEEKDAY_KEYS = ["dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat", "daySun"] as const;

function titleOf(mode: FormMode, text: UiText): string {
  switch (mode.kind) {
    case "create":
      return text.lessonNew;
    case "move":
      return text.lessonFormMove;
    case "substitute":
      return text.lessonFormSubstitute;
  }
}

export function LessonForm({
  mode,
  groups,
  teachers,
  onClose,
  onSaved,
  onStale,
}: LessonFormProps): JSX.Element {
  const { text, locale } = useLocale();
  const api = usePanelApi();
  const first = mode.kind === "create" ? mode.start : new Date(mode.lesson.starts_at);
  const firstEnd = mode.kind === "create" ? addHours(first, 1) : new Date(mode.lesson.ends_at);

  const [group, setGroup] = useState<string | null>(null);
  const [start, setStart] = useState(toLocalInput(first));
  const [end, setEnd] = useState(toLocalInput(firstEnd));
  const [repeat, setRepeat] = useState(false);
  const [days, setDays] = useState<string[]>([]);
  const [until, setUntil] = useState<string | null>(null);
  const [teacher, setTeacher] = useState<string | null>(
    mode.kind === "substitute" ? String(mode.lesson.teacher.id) : null,
  );
  const [problem, setProblem] = useState<LessonProblem | null>(null);
  const [busy, setBusy] = useState(false);

  const startDate = fromLocalInput(start);
  const firstDay = startDate ? apiWeekday(startDate) : null;
  const checkedDays = firstDay === null ? days : [...new Set([...days, String(firstDay)])];
  const untilValue = until ?? (startDate ? defaultUntil(startDate) : undefined);

  const groupOptions = groups.map((g) => ({ value: String(g.id), label: g.name }));
  const teacherOptions = (teachers ?? []).map((person) => ({
    value: String(person.id),
    label: person.is_active ? personLabel(person) : `${personLabel(person)} (${text.personDisabledMark})`,
    disabled: !person.is_active,
  }));

  // Moving the start moves the end with it: the lesson keeps its length
  const changeStart = (value: ISODateTimeString | undefined): void => {
    const next = value ?? "";
    const before = fromLocalInput(start);
    const after = fromLocalInput(next);
    const length = before && fromLocalInput(end) ? fromLocalInput(end)!.getTime() - before.getTime() : null;
    setStart(next);
    if (after && length !== null && length > 0) {
      setEnd(toLocalInput(new Date(after.getTime() + length)));
    }
  };

  const fail = (message: string): void => setProblem({ message, lines: [], stale: false });

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setProblem(null);
    const starts = fromLocalInput(start);
    const ends = fromLocalInput(end);
    const timed = mode.kind !== "substitute";
    if (timed && (!starts || !ends || ends <= starts)) {
      fail(text.lessonFormInvalid);
      return;
    }
    if (mode.kind === "create" && group === null) {
      fail(text.lessonFormInvalid);
      return;
    }
    if (mode.kind === "substitute" && teacher === null) {
      fail(text.lessonFormInvalid);
      return;
    }
    if (repeat && starts && untilValue !== undefined && untilValue < localDateKey(starts)) {
      fail(text.lessonInvalidTime);
      return;
    }
    setBusy(true);
    try {
      let saved: Lesson[];
      if (mode.kind === "create") {
        const body: LessonCreate = {
          group_id: Number(group),
          starts_at: starts!.toISOString(),
          ends_at: ends!.toISOString(),
        };
        if (teacher !== null) {
          body.teacher_id = Number(teacher);
        }
        if (repeat && untilValue !== undefined) {
          body.repeat = {
            weekdays: checkedDays.map(Number).sort((a, b) => a - b),
            until: untilValue,
            timezone: browserZone(),
          };
        }
        saved = await api.createLessons(body);
      } else if (mode.kind === "move") {
        saved = [
          await api.updateLesson(mode.lesson.id, {
            starts_at: starts!.toISOString(),
            ends_at: ends!.toISOString(),
          }),
        ];
      } else {
        saved = [await api.updateLesson(mode.lesson.id, { teacher_id: Number(teacher) })];
      }
      setBusy(false);
      onSaved(saved);
    } catch (err) {
      setBusy(false);
      const found = describeLessonProblem(err, text, locale);
      if (found.stale) {
        onStale(found);
      } else {
        setProblem(found);
      }
    }
  };

  const title = titleOf(mode, text);
  return (
    <Dialog isOpen onOpenChange={(open) => (open ? undefined : onClose())} purpose="form" width={520}>
      <DialogHeader title={title} onOpenChange={(open) => (open ? undefined : onClose())} />
      <form onSubmit={(event) => void submit(event)}>
        <VStack gap={3} padding={4}>
          {mode.kind === "create" ? (
            <Selector
              label={text.lessonGroup}
              options={groupOptions}
              value={group ?? undefined}
              onChange={(value) => setGroup(value)}
              hasSearch
              searchPlaceholder={text.panelSearch}
              placeholder={text.lessonGroupPlaceholder}
              emptySearchText={text.groupsEmpty}
            />
          ) : null}
          {mode.kind !== "substitute" ? (
            <>
              <DateTimeInput
                label={text.lessonStart}
                timeLabel={text.lessonStartTime}
                value={(start || undefined) as ISODateTimeString | undefined}
                onChange={changeStart}
                hourFormat="24h"
                timeIncrement={5}
              />
              <DateTimeInput
                label={text.lessonEnd}
                timeLabel={text.lessonEndTime}
                value={(end || undefined) as ISODateTimeString | undefined}
                onChange={(value) => setEnd(value ?? "")}
                hourFormat="24h"
                timeIncrement={5}
                min={(start || undefined) as ISODateTimeString | undefined}
              />
            </>
          ) : null}
          {mode.kind === "create" ? (
            <>
              <Switch label={text.lessonRepeat} value={repeat} onChange={setRepeat} />
              {repeat ? (
                <>
                  <VStack gap={1} role="group" aria-label={text.lessonWeekdays}>
                    <Text weight="semibold" size="sm">
                      {text.lessonWeekdays}
                    </Text>
                    <HStack gap={3} wrap="wrap">
                      {WEEKDAY_KEYS.map((key, index) => (
                        <CheckboxInput
                          key={key}
                          label={text[key]}
                          size="sm"
                          value={checkedDays.includes(String(index))}
                          isDisabled={index === firstDay}
                          onChange={(on) =>
                            setDays(
                              on ? [...days, String(index)] : days.filter((day) => day !== String(index)),
                            )
                          }
                        />
                      ))}
                    </HStack>
                    <Text size="sm" color="secondary">
                      {text.lessonWeekdayFixed}
                    </Text>
                  </VStack>
                  <DateInput
                    label={text.lessonUntil}
                    value={untilValue as ISODateString | undefined}
                    onChange={(value) => setUntil(value ?? null)}
                    min={startDate ? (localDateKey(startDate) as ISODateString) : undefined}
                  />
                </>
              ) : null}
            </>
          ) : null}
          {teachers !== null && mode.kind === "create" ? (
            <Selector
              label={text.lessonTeacher}
              options={teacherOptions}
              value={teacher}
              onChange={setTeacher}
              hasClear
              hasSearch
              searchPlaceholder={text.panelSearch}
              placeholder={text.lessonTeacherDefault}
              emptySearchText={text.peopleNone}
            />
          ) : null}
          {teachers !== null && mode.kind === "substitute" ? (
            <Selector
              label={text.lessonTeacher}
              options={teacherOptions}
              value={teacher ?? undefined}
              onChange={(value) => setTeacher(value)}
              hasSearch
              searchPlaceholder={text.panelSearch}
              emptySearchText={text.peopleNone}
            />
          ) : null}
          {problem ? <ProblemBanner problem={problem} /> : null}
          <HStack gap={2} hAlign="end">
            <Button label={text.cancel} variant="ghost" onClick={onClose} />
            <Button type="submit" variant="primary" label={text.save} isLoading={busy} />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
