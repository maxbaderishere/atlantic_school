// The schedule tab: a calendar of lessons (week by default, also day and month), the form of a lesson
// and its card. A teacher sees and changes own lessons; an admin sees all, each teacher in a colour
// and by name, and may filter by one teacher. The server decides what is allowed; this only shows.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "@heroicons/react/24/outline";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";

import { personLabel } from "../../../core/shared/panel-api.ts";
import type { Group, Lesson, Person, Scope } from "../../../core/shared/panel-api.ts";
import { browserZone, rangeQuery, slotStart } from "../../../core/shared/schedule-dates.ts";
import { fillIn } from "../../../core/shared/ui-text.ts";
import { useLocale } from "../../../shared/i18n.tsx";
import { useSignedIn } from "../../auth/session.tsx";
import { RemoteView } from "../RemoteView.tsx";
import { usePanelApi } from "../use-panel-api.ts";
import { useRemote } from "../use-remote.ts";
import type {
  CalendarLesson,
  CalendarRange,
  CalendarView,
  LessonDrop,
  ScheduleCalendarHandle,
} from "./calendar-types.ts";
import { describeLessonProblem } from "./lesson-errors.ts";
import type { LessonProblem } from "./lesson-errors.ts";
import { LessonCard } from "./LessonCard.tsx";
import { LessonForm } from "./LessonForm.tsx";
import type { FormMode } from "./LessonForm.tsx";
import { statusLabel } from "./lesson-status.ts";
import { ProblemBanner } from "./ProblemBanner.tsx";
import { paletteAssigner } from "./teacher-palette.ts";

// FullCalendar is a chunk of its own, loaded only when this tab opens
const ScheduleCalendar = lazy(() =>
  import("./ScheduleCalendar.tsx").then((module) => ({ default: module.ScheduleCalendar })),
);

/** A screen narrower than this starts with the day, not the week. */
const NARROW_SCREEN = "(max-width: 640px)";
const NOW_REFRESH_MS = 30_000;

interface Meta {
  groups: Group[];
  /** Everyone, for an admin (teachers to filter by and to substitute); empty for a teacher. */
  people: Person[];
}

function initialView(): CalendarView {
  const narrow = typeof window.matchMedia === "function" && window.matchMedia(NARROW_SCREEN).matches;
  return narrow ? "timeGridDay" : "timeGridWeek";
}

export function SchedulePage(): JSX.Element {
  const api = usePanelApi();
  const isAdmin = useSignedIn().user.role === "admin";
  const load = useCallback(async (): Promise<Meta> => {
    const [groups, people] = await Promise.all([api.listGroups(), isAdmin ? api.listPeople() : []]);
    return { groups, people };
  }, [api, isAdmin]);
  const { state, reload } = useRemote(load);
  return (
    <RemoteView state={state} reload={reload}>
      {(meta) => <ScheduleBody meta={meta} isAdmin={isAdmin} />}
    </RemoteView>
  );
}

function ScheduleBody({ meta, isAdmin }: { meta: Meta; isAdmin: boolean }): JSX.Element {
  const { text, locale } = useLocale();
  const api = usePanelApi();
  const calendar = useRef<ScheduleCalendarHandle>(null);

  const [view, setView] = useState<CalendarView>(initialView);
  const [range, setRange] = useState<CalendarRange | null>(null);
  const [teacherFilter, setTeacherFilter] = useState<string | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloads, setReloads] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [saving, setSaving] = useState<ReadonlySet<number>>(new Set());
  const [notice, setNotice] = useState<LessonProblem | null>(null);
  const [form, setForm] = useState<FormMode | null>(null);
  const [cardId, setCardId] = useState<number | null>(null);

  // The clock of the calendar: the line of the present moment and "already started"
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), NOW_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  // One request per range, teacher and reload; an answer of an older request is dropped
  const sequence = useRef(0);
  const asked = useRef("");
  useEffect(() => {
    if (range === null) {
      return;
    }
    const query = rangeQuery(range.start, range.end);
    const key = `${query.from}|${query.to}|${teacherFilter ?? ""}|${reloads}`;
    if (asked.current === key) {
      return;
    }
    asked.current = key;
    const mine = ++sequence.current;
    api.listLessons({ ...query, teacherId: teacherFilter === null ? undefined : Number(teacherFilter) }).then(
      (data) => {
        if (mine === sequence.current) {
          setLessons(data);
          setLoadFailed(false);
        }
      },
      () => {
        if (mine === sequence.current) {
          setLoadFailed(true);
        }
      },
    );
  }, [api, range, teacherFilter, reloads]);

  const reloadLessons = useCallback(() => setReloads((count) => count + 1), []);

  /** Puts the lessons the server answered with in place of the ones on the screen. */
  const merge = useCallback((changed: Lesson[]) => {
    const byId = new Map(changed.map((lesson) => [lesson.id, lesson]));
    setLessons((current) => current.map((lesson) => byId.get(lesson.id) ?? lesson));
  }, []);

  const stale = (problem: LessonProblem): void => {
    setForm(null);
    setCardId(null);
    setNotice(problem);
    reloadLessons();
  };

  const drop = async ({ id, start, end, revert }: LessonDrop): Promise<void> => {
    setNotice(null);
    setSaving((current) => new Set(current).add(id));
    try {
      merge([await api.updateLesson(id, { starts_at: start.toISOString(), ends_at: end.toISOString() })]);
    } catch (err) {
      revert();
      const problem = describeLessonProblem(err, text, locale);
      setNotice(problem);
      if (problem.stale) {
        reloadLessons();
      }
    }
    setSaving((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  };

  const teachers = useMemo(
    () => meta.people.filter((person) => person.role === "teacher" || person.role === "admin"),
    [meta.people],
  );
  // The colour of a teacher is their place in the list the admin loaded: it holds while the page is open
  const colourOf = useMemo(() => paletteAssigner(teachers.map((person) => person.id)), [teachers]);

  const calendarLessons = useMemo<CalendarLesson[]>(
    () =>
      lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.group.name,
        start: new Date(lesson.starts_at),
        end: new Date(lesson.ends_at),
        status: lesson.status,
        statusLabel: statusLabel(lesson.status, text),
        teacherId: lesson.teacher.id,
        teacherName: isAdmin ? personLabel(lesson.teacher) : null,
        palette: colourOf(lesson.teacher.id),
        editable: lesson.status === "planned" && !saving.has(lesson.id),
      })),
    [lessons, isAdmin, saving, text, colourOf],
  );

  const teacherOptions = teachers.map((person) => ({ value: String(person.id), label: personLabel(person) }));

  const card = cardId === null ? null : (lessons.find((lesson) => lesson.id === cardId) ?? null);

  const openNew = (date: Date, allDay: boolean): void =>
    setForm({ kind: "create", start: slotStart(date, allDay, now) });

  const removed = (id: number, scope: Scope): void => {
    if (scope === "one") {
      setLessons((current) => current.filter((lesson) => lesson.id !== id));
    } else {
      reloadLessons();
    }
  };

  return (
    <VStack gap={3}>
      <HStack gap={2} wrap="wrap" vAlign="center">
        <IconButton
          label={text.schedulePrev}
          variant="secondary"
          icon={<Icon icon={ChevronLeftIcon} size="xsm" />}
          onClick={() => calendar.current?.prev()}
        />
        <IconButton
          label={text.scheduleNext}
          variant="secondary"
          icon={<Icon icon={ChevronRightIcon} size="xsm" />}
          onClick={() => calendar.current?.next()}
        />
        <Button label={text.scheduleToday} variant="secondary" onClick={() => calendar.current?.today()} />
        <Text weight="semibold">{range?.title ?? ""}</Text>
        <SegmentedControl
          label={text.scheduleViews}
          value={view}
          onChange={(value) => setView(value as CalendarView)}
        >
          <SegmentedControlItem value="timeGridDay" label={text.viewDay} />
          <SegmentedControlItem value="timeGridWeek" label={text.viewWeek} />
          <SegmentedControlItem value="dayGridMonth" label={text.viewMonth} />
        </SegmentedControl>
        {isAdmin ? (
          <Selector
            label={text.scheduleTeacherFilter}
            isLabelHidden
            options={teacherOptions}
            value={teacherFilter}
            onChange={setTeacherFilter}
            hasClear
            hasSearch
            searchPlaceholder={text.panelSearch}
            placeholder={text.scheduleAllTeachers}
            emptySearchText={text.peopleNone}
          />
        ) : null}
        <Button
          label={text.lessonNew}
          variant="primary"
          icon={<Icon icon={PlusIcon} size="xsm" />}
          onClick={() => openNew(now, true)}
        />
      </HStack>

      {notice ? <ProblemBanner problem={notice} /> : null}
      {loadFailed ? (
        <Banner
          role="alert"
          status="error"
          title={text.scheduleLoadFailed}
          endContent={<Button label={text.tryAgain} onClick={reloadLessons} />}
        />
      ) : null}

      <Suspense
        fallback={
          <Center padding={6}>
            <Spinner label={text.panelLoading} />
          </Center>
        }
      >
        <ScheduleCalendar
          ref={calendar}
          lessons={calendarLessons}
          view={view}
          locale={locale}
          now={now}
          onRange={setRange}
          onSlotClick={openNew}
          onLessonClick={setCardId}
          onLessonDrop={(change) => void drop(change)}
        />
      </Suspense>
      <Text size="sm" color="secondary">
        {fillIn(text.scheduleZone, { zone: browserZone() })}
      </Text>

      {form ? (
        <LessonForm
          mode={form}
          groups={meta.groups}
          teachers={isAdmin ? teachers : null}
          onClose={() => setForm(null)}
          onSaved={(saved) => {
            setForm(null);
            const handedOver =
              form.kind !== "create" && saved.some((lesson) => lesson.teacher.id !== form.lesson.teacher.id);
            if (form.kind === "create" || (handedOver && teacherFilter !== null)) {
              // A lesson given to a substitute no longer belongs to the teacher the list is filtered by
              reloadLessons();
            } else {
              merge(saved);
            }
          }}
          onStale={stale}
        />
      ) : null}
      {card ? (
        <LessonCard
          lesson={card}
          isAdmin={isAdmin}
          now={now}
          onClose={() => setCardId(null)}
          onMove={() => {
            setCardId(null);
            setForm({ kind: "move", lesson: card });
          }}
          onSubstitute={() => {
            setCardId(null);
            setForm({ kind: "substitute", lesson: card });
          }}
          onChanged={merge}
          onDeleted={removed}
          onStale={stale}
        />
      ) : null}
    </VStack>
  );
}
