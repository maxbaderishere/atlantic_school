// /teacher/people (admins only): everyone on the site with the name, login, nick and role. The
// admin sets names, makes or unmakes teachers and credits lessons to students; `admin` changes only
// by the CLI.
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Switch } from "@astryxdesign/core/Switch";
import { pixel, Table } from "@astryxdesign/core/Table";
import type { TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { PencilIcon, WalletIcon } from "@heroicons/react/24/outline";
import { useCallback, useState } from "react";
import type { JSX } from "react";

import { personLabel } from "../../core/shared/panel-api.ts";
import type { Balance, Person, Role } from "../../core/shared/panel-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";
import { AdjustBalanceDialog } from "../account/AdjustBalanceDialog.tsx";
import { NameDialog } from "./NameDialog.tsx";
import { RemoteView } from "./RemoteView.tsx";
import { useNarrow } from "./use-narrow.ts";
import { describePanelError, describeRoleInUse } from "./panel-errors.ts";
import { usePanelApi } from "./use-panel-api.ts";
import { useRemote } from "./use-remote.ts";

const ROLE_TEXT: Record<Role, (text: UiText) => string> = {
  student: (text) => text.roleStudent,
  teacher: (text) => text.roleTeacher,
  admin: (text) => text.roleAdmin,
};

/** True when the name, the login or the nick holds the query, case ignored. */
function matches(person: Person, query: string): boolean {
  const wanted = query.trim().toLowerCase();
  return [person.name ?? "", person.username, person.mc_nick].some((field) =>
    field.toLowerCase().includes(wanted),
  );
}

export function PeoplePage(): JSX.Element {
  const text = useText();
  const narrow = useNarrow();
  const api = usePanelApi();
  const load = useCallback(() => api.listPeople(), [api]);
  const { state, reload, update } = useRemote(load);
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<Person | null>(null);
  const [crediting, setCrediting] = useState<Person | null>(null);
  const [problem, setProblem] = useState<string[]>([]);
  const [busy, setBusy] = useState<ReadonlySet<number>>(new Set());

  const replace = useCallback(
    (changed: Person) =>
      update((people) => people.map((person) => (person.id === changed.id ? changed : person))),
    [update],
  );

  const showTracked = useCallback(
    (id: number, balance: Balance) =>
      update((people) =>
        people.map((person) => (person.id === id ? { ...person, balance_tracked: balance.tracked } : person)),
      ),
    [update],
  );

  const changeRole = async (person: Person, teacher: boolean): Promise<void> => {
    setProblem([]);
    setBusy((ids) => new Set(ids).add(person.id));
    try {
      replace(await api.updatePerson(person.id, { role: teacher ? "teacher" : "student" }));
    } catch (err) {
      setProblem(
        describeRoleInUse(err, text, personLabel(person), teacher) ?? [describePanelError(err, text)],
      );
    } finally {
      setBusy((ids) => {
        const rest = new Set(ids);
        rest.delete(person.id);
        return rest;
      });
    }
  };

  const columns: TableColumn<Person>[] = [
    {
      key: "name",
      header: text.peopleNameLabel,
      renderCell: (person) => (
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Text color={person.name === null ? "secondary" : "primary"}>{personLabel(person)}</Text>
          {person.is_active ? null : <Badge variant="warning" label={text.personDisabled} />}
          {person.role === "student" && !person.balance_tracked ? (
            <Text size="sm" color="secondary">
              {text.balanceUntracked}
            </Text>
          ) : null}
        </HStack>
      ),
    },
    // A phone keeps the name, the role and the actions: the login and the nick do not fit beside them
    ...(narrow
      ? []
      : [
          {
            key: "username",
            header: text.peopleLogin,
            renderCell: (person: Person) => <Text>{person.username}</Text>,
          },
          {
            key: "mc_nick",
            header: text.peopleNick,
            renderCell: (person: Person) => <Text>{person.mc_nick}</Text>,
          },
        ]),
    {
      key: "role",
      header: text.peopleRole,
      renderCell: (person) => <Text>{ROLE_TEXT[person.role](text)}</Text>,
    },
    {
      key: "actions",
      header: "",
      align: "end",
      // The switch and two buttons side by side: a third of a phone's width would cut the switch
      width: narrow ? pixel(120) : undefined,
      renderCell: (person) => (
        <HStack gap={narrow ? 1 : 3} vAlign="center" hAlign="end">
          {person.role === "admin" ? null : (
            <Switch
              label={fillIn(text.peopleTeacherSwitch, { who: personLabel(person) })}
              isLabelHidden
              value={person.role === "teacher"}
              isDisabled={busy.has(person.id)}
              onChange={(on) => void changeRole(person, on)}
            />
          )}
          {person.role === "student" ? (
            <IconButton
              label={fillIn(text.balanceOfPerson, { who: personLabel(person) })}
              size="sm"
              variant="ghost"
              icon={<Icon icon={WalletIcon} size="xsm" />}
              onClick={() => setCrediting(person)}
            />
          ) : null}
          <IconButton
            label={fillIn(text.peopleEditName, { who: personLabel(person) })}
            size="sm"
            variant="ghost"
            icon={<Icon icon={PencilIcon} size="xsm" />}
            onClick={() => setRenaming(person)}
          />
        </HStack>
      ),
    },
  ];

  return (
    <RemoteView state={state} reload={reload}>
      {(people) => (
        <VStack gap={4}>
          <TextInput
            label={text.peopleSearch}
            isLabelHidden
            placeholder={text.peopleSearch}
            startIcon="search"
            autoComplete="off"
            hasClear
            value={query}
            onChange={setQuery}
          />
          {problem.length > 0 ? (
            <Banner role="alert" status="error" title={problem[0]} description={problem.slice(1).join(" ")} />
          ) : null}
          <Table
            data={people.filter((person) => matches(person, query))}
            columns={columns}
            idKey="id"
            emptyState={<EmptyState title={text.peopleNone} isCompact />}
          />
          {crediting ? (
            <AdjustBalanceDialog
              person={crediting}
              onClose={() => setCrediting(null)}
              onBalance={showTracked}
            />
          ) : null}
          {renaming ? (
            <NameDialog
              person={renaming}
              onClose={() => setRenaming(null)}
              onSaved={(changed) => {
                replace(changed);
                setRenaming(null);
              }}
            />
          ) : null}
        </VStack>
      )}
    </RemoteView>
  );
}
