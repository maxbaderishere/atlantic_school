// The card of a lesson: group, time, teacher, students and status, the actions that fit the status
// (move, cancel, conducted, and for an admin substitution and delete) and, once the lesson is
// conducted, the teacher's feedback as plain text. Unsaved feedback is not lost when the card closes.
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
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
import { describeLessonProblem } from "./lesson-errors.ts";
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

/** Texts typed in the card and not saved yet: undefined means "as saved". */
interface Edits {
  lesson?: string;
  students: Record<number, string>;
}

const NO_EDITS: Edits = { students: {} };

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
  const [edits, setEdits] = useState<Edits>(NO_EDITS);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const start = new Date(lesson.starts_at);
  const end = new Date(lesson.ends_at);
  const planned = lesson.status === "planned";
  const started = start <= now;
  const series = lesson.series_id !== null;

  const lessonText = edits.lesson ?? lesson.feedback;
  const studentText = (id: number, savedText: string): string => edits.students[id] ?? savedText;
  const dirty =
    (edits.lesson !== undefined && edits.lesson !== lesson.feedback) ||
    lesson.participants.some(
      (p) => edits.students[p.id] !== undefined && edits.students[p.id] !== p.feedback,
    );

  const requestClose = (): void => (dirty ? setAskDiscard(true) : onClose());

  /** Runs a request; the card shows its error, or hands over to the page when the lesson is stale. */
  const run = async (request: () => Promise<void>): Promise<void> => {
    setBusy(true);
    setProblem(null);
    setSaved(false);
    try {
      await request();
    } catch (err) {
      const found = describeLessonProblem(err, text, locale);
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

  const saveFeedback = (): Promise<void> =>
    run(async () => {
      const answer = await api.saveFeedback(lesson.id, {
        feedback: lessonText,
        participants: lesson.participants.map((p) => ({
          student_id: p.id,
          feedback: studentText(p.id, p.feedback),
        })),
      });
      setEdits(NO_EDITS);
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
          subtitle={`${formatDay(start, locale)}, ${formatSpan(start, end)}`}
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
              <Text>
                {lesson.participants.length > 0
                  ? lesson.participants.map(personLabel).join(", ")
                  : text.groupNoMembers}
              </Text>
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

          {lesson.status === "conducted" ? (
            <VStack gap={3}>
              <Text size="sm" color="secondary">
                {fillIn(text.feedbackHint, { max: FEEDBACK_MAX })}
              </Text>
              <TextArea
                label={text.feedbackLesson}
                value={lessonText}
                rows={3}
                htmlMaxLength={FEEDBACK_MAX}
                onChange={(value) => setEdits({ ...edits, lesson: value.slice(0, FEEDBACK_MAX) })}
              />
              {lesson.participants.map((participant) => (
                <TextArea
                  key={participant.id}
                  label={fillIn(text.feedbackStudent, { name: personLabel(participant) })}
                  value={studentText(participant.id, participant.feedback)}
                  rows={2}
                  htmlMaxLength={FEEDBACK_MAX}
                  onChange={(value) =>
                    setEdits({
                      ...edits,
                      students: { ...edits.students, [participant.id]: value.slice(0, FEEDBACK_MAX) },
                    })
                  }
                />
              ))}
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
