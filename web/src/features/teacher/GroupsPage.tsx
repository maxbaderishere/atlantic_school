// /teacher/groups: the groups of the school. An admin sees all of them and makes, changes and
// deletes them; a teacher sees own groups, read-only.
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Table } from "@astryxdesign/core/Table";
import type { TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { PencilIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useCallback, useState } from "react";
import type { JSX } from "react";

import { personLabel } from "../../core/shared/panel-api.ts";
import type { Group, Person } from "../../core/shared/panel-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { GroupDialog } from "./GroupDialog.tsx";
import { RemoteView } from "./RemoteView.tsx";
import { useNarrow } from "./use-narrow.ts";
import { describePanelError } from "./panel-errors.ts";
import { usePanelApi } from "./use-panel-api.ts";
import { useRemote } from "./use-remote.ts";

interface Loaded {
  groups: Group[];
  /** Everyone, for the form of an admin; empty for a teacher, who may not ask for it. */
  people: Person[];
}

/** The form that is open: a new group, a group being changed, or none. */
type Editing = { group: Group | null } | null;

export function GroupsPage(): JSX.Element {
  const text = useText();
  const narrow = useNarrow();
  const api = usePanelApi();
  const isAdmin = useSignedIn().user.role === "admin";
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Group | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(async (): Promise<Loaded> => {
    const [groups, people] = await Promise.all([api.listGroups(), isAdmin ? api.listPeople() : []]);
    return { groups, people };
  }, [api, isAdmin]);
  const { state, reload, refresh } = useRemote(load);

  const remove = async (group: Group): Promise<void> => {
    setDeleteError("");
    try {
      await api.deleteGroup(group.id);
    } catch (err) {
      setDeleteError(describePanelError(err, text));
    }
    setDeleting(null);
    await refresh();
  };

  const columns = (): TableColumn<Group>[] => [
    {
      key: "name",
      header: text.groupName,
      renderCell: (group) =>
        // A phone shows the teacher under the name: a column of their own would squeeze the words
        narrow && isAdmin ? (
          <VStack gap={0}>
            <Text>{group.name}</Text>
            <Text size="sm" color="secondary">
              {personLabel(group.teacher)}
            </Text>
          </VStack>
        ) : (
          <Text>{group.name}</Text>
        ),
    },
    ...(isAdmin && !narrow
      ? [
          {
            key: "teacher",
            header: text.groupTeacher,
            renderCell: (group: Group) => <Text>{personLabel(group.teacher)}</Text>,
          },
        ]
      : []),
    {
      key: "members",
      header: text.groupMembers,
      renderCell: (group) => (
        <Text color={group.members.length === 0 ? "secondary" : "primary"}>
          {group.members.length === 0 ? text.groupNoMembers : group.members.map(personLabel).join(", ")}
        </Text>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: "actions",
            header: "",
            align: "end" as const,
            renderCell: (group: Group) => (
              <HStack gap={1} hAlign="end">
                <IconButton
                  label={fillIn(text.groupEditNamed, { name: group.name })}
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={PencilIcon} size="xsm" />}
                  onClick={() => setEditing({ group })}
                />
                <IconButton
                  label={fillIn(text.groupDeleteNamed, { name: group.name })}
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={TrashIcon} size="xsm" />}
                  onClick={() => setDeleting(group)}
                />
              </HStack>
            ),
          },
        ]
      : []),
  ];

  return (
    <RemoteView state={state} reload={reload}>
      {({ groups, people }) => (
        <VStack gap={4}>
          {isAdmin ? (
            <HStack hAlign="end">
              <Button
                variant="primary"
                label={text.groupNew}
                icon={<Icon icon={PlusIcon} size="xsm" />}
                onClick={() => setEditing({ group: null })}
              />
            </HStack>
          ) : null}
          {deleteError ? <Banner role="alert" status="error" title={deleteError} /> : null}
          <Table
            data={groups}
            columns={columns()}
            idKey="id"
            emptyState={<EmptyState title={isAdmin ? text.groupsEmpty : text.groupsEmptyTeacher} isCompact />}
          />
          {editing ? (
            <GroupDialog
              group={editing.group}
              people={people}
              onClose={() => setEditing(null)}
              onSaved={async () => {
                setEditing(null);
                await refresh();
              }}
            />
          ) : null}
          <AlertDialog
            isOpen={deleting !== null}
            onOpenChange={(open) => (open ? undefined : setDeleting(null))}
            title={text.groupDeleteTitle}
            description={deleting ? fillIn(text.groupDeleteBody, { name: deleting.name }) : ""}
            actionLabel={text.delete}
            cancelLabel={text.cancel}
            onAction={() => (deleting ? remove(deleting) : undefined)}
          />
        </VStack>
      )}
    </RemoteView>
  );
}
