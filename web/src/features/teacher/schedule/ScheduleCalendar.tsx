// The calendar of the schedule: FullCalendar behind a small typed interface. This is the only file
// that knows FullCalendar, and the only one that loads it (its own chunk, only for this screen).
// Its colours come from the Astryx theme through schedule-calendar.css, so both themes work.
import FullCalendar from "@fullcalendar/react";
import type {
  CalendarRef,
  DateClickInfo,
  DatesSetInfo,
  EventDropInfo,
  EventResizeDoneInfo,
} from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import ptBrLocale from "@fullcalendar/react/locales/pt-br";
import ruLocale from "@fullcalendar/react/locales/ru";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import classicTheme from "@fullcalendar/react/themes/classic";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { CheckCircleIcon, XCircleIcon } from "@heroicons/react/16/solid";
import { useEffect, useImperativeHandle, useMemo, useRef } from "react";
import type { JSX } from "react";

import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "./schedule-calendar.css";

import type { CalendarLesson, ScheduleCalendarProps } from "./calendar-types.ts";
import { paletteColors } from "./teacher-palette.ts";

const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin, classicTheme];
const LOCALES = [ruLocale, ptBrLocale];
const FC_LOCALE = { ru: "ru", "pt-br": "pt-br" } as const;
const TIME_FORMAT = { hour: "2-digit", minute: "2-digit", hour12: false } as const;

/** One lesson inside the calendar: time, group, teacher (admin), status in words. */
function LessonContent({ lesson, timeText }: { lesson: CalendarLesson; timeText: string }): JSX.Element {
  const cancelled = lesson.status === "cancelled";
  return (
    <VStack gap={0}>
      <HStack gap={1} vAlign="center">
        {lesson.status === "conducted" ? <Icon icon={CheckCircleIcon} size="xsm" color="inherit" /> : null}
        {cancelled ? <Icon icon={XCircleIcon} size="xsm" color="inherit" /> : null}
        <Text color="inherit" size="2xs" weight="semibold" hasTabularNumbers>
          {timeText}
        </Text>
      </HStack>
      <Text color="inherit" size="xsm" weight="semibold" hasStrikethrough={cancelled} maxLines={2}>
        {lesson.title}
      </Text>
      {lesson.teacherName ? (
        <Text color="inherit" size="2xs" hasStrikethrough={cancelled} maxLines={1}>
          {lesson.teacherName}
        </Text>
      ) : null}
      {lesson.status === "planned" ? null : (
        <Text color="inherit" size="2xs" weight="semibold">
          {lesson.statusLabel}
        </Text>
      )}
    </VStack>
  );
}

/** Marks the element of a lesson for tests and styles: which lesson, its status, its teacher and colour. */
function stamp(el: Element, lesson: CalendarLesson | undefined): void {
  if (lesson) {
    el.setAttribute("data-status", lesson.status);
    el.setAttribute("data-teacher", String(lesson.teacherId));
    el.setAttribute("data-palette", lesson.palette);
  }
}

export function ScheduleCalendar({
  lessons,
  view,
  locale,
  now,
  onRange,
  onSlotClick,
  onLessonClick,
  onLessonDrop,
  ref,
}: ScheduleCalendarProps): JSX.Element {
  const calendar = useRef<CalendarRef>(null);
  const root = useRef<HTMLElement>(null);
  const byId = useMemo(() => new Map(lessons.map((lesson) => [String(lesson.id), lesson])), [lessons]);
  const latest = useRef(byId);

  // The element of a lesson stays when its data changes: mark it again
  useEffect(() => {
    latest.current = byId;
    for (const el of root.current?.querySelectorAll("[data-lesson-id]") ?? []) {
      stamp(el, byId.get(el.getAttribute("data-lesson-id") ?? ""));
    }
  }, [byId]);

  // The view is chosen by the page; the calendar only starts in it
  useEffect(() => {
    const api = calendar.current?.getApi();
    if (api && api.view.type !== view) {
      api.changeView(view);
    }
  }, [view]);

  useImperativeHandle(ref, () => ({
    prev: () => calendar.current?.getApi().prev(),
    next: () => calendar.current?.getApi().next(),
    today: () => calendar.current?.getApi().today(),
  }));

  const events = useMemo(
    () =>
      lessons.map((lesson) => {
        const colors = paletteColors(lesson.palette);
        return {
          id: String(lesson.id),
          title: lesson.title,
          start: lesson.start,
          end: lesson.end,
          color: colors.background,
          contrastColor: colors.text,
          editable: lesson.editable,
        };
      }),
    [lessons],
  );

  const drop = (info: EventDropInfo | EventResizeDoneInfo): void => {
    const { start, end } = info.event;
    if (start === null || end === null) {
      info.revert();
      return;
    }
    onLessonDrop({ id: Number(info.event.id), start, end, revert: info.revert });
  };

  return (
    <VStack ref={root} className="school-calendar" gap={0}>
      <FullCalendar
        ref={calendar}
        plugins={PLUGINS}
        locales={LOCALES}
        locale={FC_LOCALE[locale]}
        // The week is Monday to Sunday, as the API counts the days
        firstDay={1}
        initialView={view}
        now={now}
        headerToolbar={false}
        allDaySlot={false}
        nowIndicator
        height={view === "dayGridMonth" ? "auto" : "72dvh"}
        scrollTime="08:00:00"
        slotHeaderFormat={TIME_FORMAT}
        eventTimeFormat={TIME_FORMAT}
        displayEventEnd
        dayMaxEvents={3}
        events={events}
        eventClass={(info) => `school-lesson school-lesson-${byId.get(info.event.id)?.status ?? "planned"}`}
        eventContent={(info) => {
          const lesson = byId.get(info.event.id);
          return lesson ? <LessonContent lesson={lesson} timeText={info.timeText} /> : true;
        }}
        eventDidMount={({ el, event }) => {
          el.setAttribute("data-lesson-id", event.id);
          stamp(el, latest.current.get(event.id));
        }}
        datesSet={(info: DatesSetInfo) =>
          onRange({ start: info.start, end: info.end, title: info.view.title })
        }
        dateClick={(info: DateClickInfo) => onSlotClick(info.date, info.allDay)}
        eventClick={(info) => onLessonClick(Number(info.event.id))}
        eventDrop={drop}
        eventResize={drop}
      />
    </VStack>
  );
}
