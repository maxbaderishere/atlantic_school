// The form of a group: the name, the kind of its lessons, the teacher, the students. Only an admin
// opens it.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { MultiSelector } from "@astryxdesign/core/MultiSelector";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useMemo, useState } from "react";
import type { FormEvent, JSX } from "react";

import { PanelApiError, personLabel } from "../../core/shared/panel-api.ts";
import type { Group, GroupUpdate, Person } from "../../core/shared/panel-api.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { describePanelError } from "./panel-errors.ts";
import { describeLessonProblem } from "./schedule/lesson-errors.ts";
import type { LessonProblem } from "./schedule/lesson-errors.ts";
import { ProblemBanner } from "./schedule/ProblemBanner.tsx";
import { usePanelApi } from "./use-panel-api.ts";

export interface GroupDialogProps {
  /** The group being changed; null for a new one. */
  group: Group | null;
  /** Everyone the server lists: students for the members, teachers and admins for the teacher. */
  people: Person[];
  onClose: () => void;
  /** The server took the form. */
  onSaved: () => Promise<void>;
}

interface Option {
  value: string;
  label: string;
  disabled: boolean;
}

/**
 * Options for a list of people. A name shared by two people gets the login, so they can be told
 * apart; a disabled person is marked and cannot be picked unless they are already chosen.
 */
function optionsOf(people: Person[], chosen: ReadonlySet<number>, text: UiText): Option[] {
  const count = new Map<string, number>();
  for (const person of people) {
    count.set(personLabel(person), (count.get(personLabel(person)) ?? 0) + 1);
  }
  return people.map((person) => {
    let label = personLabel(person);
    if ((count.get(label) ?? 0) > 1) {
      label = `${label} (${person.username})`;
    }
    if (!person.is_active) {
      label = `${label} (${text.personDisabledMark})`;
    }
    return { value: String(person.id), label, disabled: !person.is_active && !chosen.has(person.id) };
  });
}

/** Everyone who is in `ids` or in `people`, once; a person the list lacks stays as the group names them. */
function withCurrent(people: Person[], current: Group | null, role: "teacher" | "student"): Person[] {
  const wanted = (person: Person): boolean =>
    role === "teacher" ? person.role === "teacher" || person.role === "admin" : person.role === "student";
  const list = people.filter(wanted);
  const known = new Set(list.map((person) => person.id));
  const refs = current ? (role === "teacher" ? [current.teacher] : current.members) : [];
  for (const ref of refs) {
    if (!known.has(ref.id)) {
      list.push({ ...ref, role, is_active: true, balance_tracked: true });
    }
  }
  return list;
}

export function GroupDialog({ group, people, onClose, onSaved }: GroupDialogProps): JSX.Element {
  const { text, locale } = useLocale();
  const api = usePanelApi();
  const initialMembers = useMemo(() => (group ? group.members.map((m) => String(m.id)) : []), [group]);
  const [name, setName] = useState(group?.name ?? "");
  const [kind, setKind] = useState<Group["kind"]>(group?.kind ?? "group");
  const [teacher, setTeacher] = useState<string | null>(group ? String(group.teacher.id) : null);
  const [members, setMembers] = useState<string[]>(initialMembers);
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  // A student or the teacher is busy at a lesson of the group: who and when, as on the schedule
  const [conflict, setConflict] = useState<LessonProblem | null>(null);
  const [busy, setBusy] = useState(false);

  const teacherOptions = useMemo(
    () => optionsOf(withCurrent(people, group, "teacher"), new Set(group ? [group.teacher.id] : []), text),
    [people, group, text],
  );
  const memberOptions = useMemo(
    () => optionsOf(withCurrent(people, group, "student"), new Set(group?.members.map((m) => m.id)), text),
    [people, group, text],
  );

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setNameError("");
    setFormError("");
    setConflict(null);
    const trimmed = name.trim();
    if (!trimmed || teacher === null) {
      setFormError(text.groupFormInvalid);
      return;
    }
    const memberIds = members.map(Number);
    setBusy(true);
    try {
      if (group === null) {
        await api.createGroup({
          name: trimmed,
          kind,
          teacher_id: Number(teacher),
          member_ids: memberIds,
        });
      } else {
        const changes: GroupUpdate = {};
        if (trimmed !== group.name) {
          changes.name = trimmed;
        }
        if (kind !== group.kind) {
          changes.kind = kind;
        }
        if (Number(teacher) !== group.teacher.id) {
          changes.teacher_id = Number(teacher);
        }
        // The whole list goes back, the students who stay too
        if (!sameSet(members, initialMembers)) {
          changes.member_ids = memberIds;
        }
        if (Object.keys(changes).length > 0) {
          await api.updateGroup(group.id, changes);
        }
      }
    } catch (err) {
      if (err instanceof PanelApiError && err.code === "group_name_taken") {
        setNameError(text.groupNameTaken);
      } else if (err instanceof PanelApiError && err.code === "schedule_conflict") {
        setConflict({ ...describeLessonProblem(err, text, locale), message: text.groupConflictTitle });
      } else {
        setFormError(describePanelError(err, text));
      }
      setBusy(false);
      return;
    }
    setBusy(false);
    await onSaved();
  };

  return (
    <Dialog isOpen onOpenChange={(open) => (open ? undefined : onClose())} purpose="form" width={480}>
      <DialogHeader
        title={group ? text.groupEdit : text.groupNew}
        onOpenChange={(open) => (open ? undefined : onClose())}
      />
      <form onSubmit={(event) => void submit(event)}>
        <VStack gap={3} padding={4}>
          <TextInput
            label={text.groupName}
            autoComplete="off"
            value={name}
            onChange={(value) => setName(value.slice(0, 64))}
            status={nameError ? { type: "error", message: nameError } : undefined}
          />
          <Selector
            label={text.lessonKindLabel}
            hasSearch
            searchPlaceholder={text.panelSearch}
            options={[
              { value: "group", label: text.lessonKindGroup },
              { value: "individual", label: text.lessonKindIndividual },
            ]}
            value={kind}
            onChange={(value) => setKind(value as Group["kind"])}
          />
          <Selector
            label={text.groupTeacher}
            options={teacherOptions}
            value={teacher ?? undefined}
            onChange={(value) => setTeacher(value)}
            hasSearch
            searchPlaceholder={text.panelSearch}
            placeholder={text.groupTeacherPlaceholder}
            emptySearchText={text.peopleNone}
          />
          <MultiSelector
            label={text.groupMembers}
            options={memberOptions}
            value={members}
            onChange={setMembers}
            hasSearch
            searchPlaceholder={text.groupMembersSearch}
            placeholder={text.groupMembersPlaceholder}
            emptySearchText={text.groupNoStudents}
            emptyText={text.groupNoStudents}
            triggerDisplay="badges"
          />
          {conflict ? <ProblemBanner problem={conflict} /> : null}
          {formError ? <Banner role="alert" status="error" title={formError} /> : null}
          <HStack gap={2} hAlign="end">
            <Button label={text.cancel} variant="ghost" onClick={onClose} />
            <Button type="submit" variant="primary" label={text.save} isLoading={busy} />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item) => b.includes(item));
}
