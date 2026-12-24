// The card of a lesson: group, time, teacher, students and status, the place of the manager's comment,
// the actions that fit the status (move, cancel, conducted, and for an admin substitution and delete)
// and, once the lesson is conducted, who was there and the teacher's feedback as plain text. Unsaved
// feedback is not lost when the card closes.
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { CheckCircleIcon, ClockIcon, XCircleIcon } from "@heroicons/react/16/solid";
import { useState } from "react";
import type { JSX } from "react";

import { personLabel } from "../../../core/shared/panel-api.ts";
import type { Lesson, Scope } from "../../../core/shared/panel-api.ts";
import { formatDay, formatSpan } from "../../../core/shared/schedule-dates.ts";
import { fillIn } from "../../../core/shared/ui-text.ts";
import { useLocale } from "../../../shared/i18n.tsx";
import { usePanelApi } from "../use-panel-api.ts";
import { describeAttendanceProblem, describeLessonProblem } from "./lesson-errors.ts";
import type { LessonProblem } from "./lesson-errors.ts";
import { statusLabel } from "./lesson-status.ts";
import { ProblemBanner } from "./ProblemBanner.tsx";
import { ScopeDialog } from "./ScopeDialog.tsx";

/** The longest feedback text the server takes. */
export const FEEDBACK_MAX = 4000;

export interface LessonCardProps {
  lesson: Lesson;
  isAdmin: boolean;
  now: Date;
  onClose: () => void;
  onMove: () => void;
  onSubstitute: () => void;
  /** Lessons the server answered with after a change (cancel, conduct, feedback). */
  onChanged: (lessons: Lesson[]) => void;
  /** The lesson was deleted: this one only, or this and the following ones. */
  onDeleted: (id: number, scope: Scope) => void;
  /** The lesson was changed or removed meanwhile: the page says so and reloads. */
  onStale: (problem: LessonProblem) => void;
}

type Confirm = "cancel" | "delete" | null;

export function LessonCard({
  lesson,
  isAdmin,
  now,
  onClose,
  onMove,
  onSubstitute,
  onChanged,
  onDeleted,
  onStale,
}: LessonCardProps): JSX.Element {
  const { text, locale } = useLocale();
  const api = usePanelApi();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const [problem, setProblem] = useState<LessonProblem | null>(null);
  const [draft, setDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  // Who is absent by the mark on its way to the server; null when the lesson itself says it
  const [marking, setMarking] = useState<ReadonlySet<number> | null>(null);

  const start = new Date(lesson.starts_at);
  const end = new Date(lesson.ends_at);
  const planned = lesson.status === "planned";
  const started = start <= now;
  const series = lesson.series_id !== null;

  const lessonText = draft ?? lesson.feedback;
  const dirty = lessonText !== lesson.feedback;

  const requestClose = (): void => (dirty ? setAskDiscard(true) : onClose());

  /** Runs a request; the card shows its error, or hands over to the page when the lesson is stale. */
  const run = async (
    request: () => Promise<void>,
    describe = (err: unknown): LessonProblem => describeLessonProblem(err, text, locale),
  ): Promise<void> => {
    setBusy(true);
    setProblem(null);
    setSaved(false);
    try {
      await request();
    } catch (err) {
      const found = describe(err);
      if (found.stale) {
        onStale(found);
      } else {
        setProblem(found);
      }
    }
    setBusy(false);
  };

  const cancel = (scope: Scope): Promise<void> =>
    run(async () => {
      const changed = await api.cancelLesson(lesson.id, scope);
      setConfirm(null);
      onChanged(changed);
      onClose();
    });

  const remove = (scope: Scope): Promise<void> =>
    run(async () => {
      await api.deleteLesson(lesson.id, scope);
      setConfirm(null);
      onDeleted(lesson.id, scope);
      onClose();
    });

  const conduct = (): Promise<void> =>
    run(async () => {
      onChanged([await api.conductLesson(lesson.id)]);
    });

  const markAttendance = async (studentId: number, present: boolean): Promise<void> => {
    const absent = new Set(lesson.participants.filter((p) => !p.attended).map((p) => p.id));
    if (present) {
      absent.delete(studentId);
    } else {
      absent.add(studentId);
    }
    setMarking(absent);
    await run(
      async () => {
        onChanged([await api.markAttendance(lesson.id, [...absent])]);
      },
      (err) => describeAttendanceProblem(err, text),
    );
    setMarking(null);
  };

  const saveFeedback = (): Promise<void> =>
    run(async () => {
      const answer = await api.saveFeedback(lesson.id, {
        feedback: lessonText,
        // The API clears omitted participant feedback, so keep existing comments intact.
        participants: lesson.participants.map((p) => ({
          student_id: p.id,
          feedback: p.feedback,
        })),
      });
      setDraft(undefined);
      setSaved(true);
      onChanged([answer]);
    });

  const what = {
    name: lesson.group.name,
    date: formatDay(start, locale),
    span: formatSpan(start, end),
  };
  const statusIcon =
    lesson.status === "conducted" ? CheckCircleIcon : lesson.status === "cancelled" ? XCircleIcon : ClockIcon;

  return (
    <>
      <Dialog isOpen onOpenChange={(open) => (open ? undefined : requestClose())} purpose="form" width={560}>
        <DialogHeader
          title={lesson.group.name}
          onOpenChange={(open) => (open ? undefined : requestClose())}
        />
        <VStack gap={4} padding={4}>
          <MetadataList>
            <MetadataListItem label={text.cardTime}>
              <Text>{`${formatDay(start, locale)}, ${formatSpan(start, end)}`}</Text>
            </MetadataListItem>
            <MetadataListItem label={text.cardTeacher}>
              <Text>{personLabel(lesson.teacher)}</Text>
            </MetadataListItem>
            <MetadataListItem label={text.cardStudents}>
              {lesson.participants.length === 0 ? (
                <Text>{text.groupNoMembers}</Text>
              ) : (
                <VStack gap={2}>
                  {lesson.participants.map((p) => (
                    <HStack key={p.id} gap={2} vAlign="center" wrap="wrap">
                      {lesson.status === "conducted" ? (
                        <Switch
                          label={fillIn(text.lessonAttended, { who: personLabel(p) })}
                          value={marking ? !marking.has(p.id) : p.attended}
                          isDisabled={busy}
                          onChange={(present) => void markAttendance(p.id, present)}
                        />
                      ) : (
                        <Text>{personLabel(p)}</Text>
                      )}
                      {p.out_of_lessons ? (
                        <Text size="sm" color="secondary">
                          {text.lessonOutOfLessons}
                        </Text>
                      ) : null}
                    </HStack>
                  ))}
                </VStack>
              )}
            </MetadataListItem>
            <MetadataListItem label={text.cardStatus}>
              <HStack gap={1} vAlign="center">
                <Icon icon={statusIcon} size="xsm" color="secondary" />
                <Text hasStrikethrough={lesson.status === "cancelled"}>
                  {statusLabel(lesson.status, text)}
                </Text>
              </HStack>
            </MetadataListItem>
          </MetadataList>
          {/* A place only: there are no managers yet, so nobody writes these comments */}
          <VStack gap={1}>
            <Text type="label" color="secondary">
              {text.managerComment}
            </Text>
            <Text color="secondary">{text.managerCommentSoon}</Text>
          </VStack>

          {lesson.status === "conducted" ? (
            <VStack gap={3}>
              <Text size="sm" color="secondary">
                {fillIn(text.feedbackHint, { max: FEEDBACK_MAX })}
              </Text>
              {!lesson.feedback_shared && lesson.feedback.trim() !== "" ? (
                <Banner status="warning" title={text.feedbackNotShared} />
              ) : null}
              <TextArea
                label={text.feedbackLesson}
                value={lessonText}
                rows={3}
                htmlMaxLength={FEEDBACK_MAX}
                onChange={(value) => {
                  setDraft(value.slice(0, FEEDBACK_MAX));
                  setSaved(false);
                }}
              />
              <HStack gap={2} vAlign="center">
                <Button
                  label={text.feedbackSave}
                  variant="primary"
                  isLoading={busy}
                  onClick={() => void saveFeedback()}
                />
                {saved ? (
                  <Text size="sm" color="secondary" role="status">
                    {text.feedbackSaved}
                  </Text>
                ) : null}
              </HStack>
            </VStack>
          ) : null}

          {problem ? <ProblemBanner problem={problem} /> : null}
          {planned && !started ? (
            <Text size="sm" color="secondary">
              {text.lessonNotStarted}
            </Text>
          ) : null}

          <HStack gap={2} hAlign="end" wrap="wrap">
            {planned ? (
              <>
                <Button label={text.lessonMove} variant="secondary" onClick={onMove} />
                {isAdmin ? (
                  <Button label={text.lessonSubstitute} variant="secondary" onClick={onSubstitute} />
                ) : null}
                <Button
                  label={text.lessonConduct}
                  variant="secondary"
                  isDisabled={!started}
                  isLoading={busy}
                  onClick={() => void conduct()}
                />
                <Button label={text.lessonCancel} variant="secondary" onClick={() => setConfirm("cancel")} />
              </>
            ) : null}
            {isAdmin ? (
              <Button label={text.lessonDelete} variant="destructive" onClick={() => setConfirm("delete")} />
            ) : null}
          </HStack>
        </VStack>
      </Dialog>

      {confirm !== null && series ? (
        <ScopeDialog
          title={confirm === "cancel" ? text.cancelTitle : text.deleteLessonTitle}
          body={fillIn(confirm === "cancel" ? text.cancelBody : text.deleteLessonBody, what)}
          actionLabel={confirm === "cancel" ? text.cancelAction : text.deleteLessonAction}
          keepLabel={confirm === "cancel" ? text.cancelKeep : text.deleteLessonKeep}
          isBusy={busy}
          onConfirm={(scope) => void (confirm === "cancel" ? cancel(scope) : remove(scope))}
          onClose={() => setConfirm(null)}
        />
      ) : null}
      <AlertDialog
        isOpen={confirm !== null && !series}
        onOpenChange={(open) => (open ? undefined : setConfirm(null))}
        title={confirm === "delete" ? text.deleteLessonTitle : text.cancelTitle}
        description={fillIn(confirm === "delete" ? text.deleteLessonBody : text.cancelBody, what)}
        actionLabel={confirm === "delete" ? text.deleteLessonAction : text.cancelAction}
        cancelLabel={confirm === "delete" ? text.deleteLessonKeep : text.cancelKeep}
        isActionLoading={busy}
        onAction={() => void (confirm === "delete" ? remove("one") : cancel("one"))}
      />
      <AlertDialog
        isOpen={askDiscard}
        onOpenChange={(open) => (open ? undefined : setAskDiscard(false))}
        title={text.feedbackUnsavedTitle}
        description={text.feedbackUnsavedBody}
        actionLabel={text.feedbackDiscard}
        cancelLabel={text.feedbackBack}
        onAction={onClose}
      />
    </>
  );
}
