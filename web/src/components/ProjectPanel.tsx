// Project menu in the IDE header: active project selector + live StatusDot save indicator.
import { DropdownMenu, DropdownMenuDivider, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { ArrowDownTrayIcon, DocumentPlusIcon, FolderOpenIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties, JSX } from "react";
import { useBlocker } from "react-router";

import { NeedsNameError } from "../core/shared/project-session.ts";
import type { ProjectSession, ProjectState } from "../core/shared/project-session.ts";
import { fillIn } from "../core/shared/ui-text.ts";
import { useText } from "../shared/i18n.tsx";
import { describeProjectError } from "./project-errors.ts";
import { ProjectsDialog } from "./ProjectsDialog.tsx";
import type { ProjectsDialogHandle } from "./ProjectsDialog.tsx";

export function ProjectPanel({
  session,
  state,
}: {
  session: ProjectSession | null;
  state: ProjectState | null;
}): JSX.Element {
  const text = useText();
  const dialogRef = useRef<ProjectsDialogHandle>(null);

  const saveNow = useCallback(async (): Promise<void> => {
    if (!session) {
      return;
    }
    try {
      await session.save();
    } catch (err) {
      if (err instanceof NeedsNameError) {
        dialogRef.current?.askCreateName();
      }
    }
  }, [session]);

  useEffect(() => {
    if (!session) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === "KeyS") {
        event.preventDefault();
        if (!dialogRef.current?.isOpen()) {
          void saveNow();
        }
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (session.hasUnsavedWork()) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [session, saveNow]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (session === null || !session.hasUnsavedWork()) {
      return false;
    }
    if (currentLocation.pathname !== nextLocation.pathname) {
      return true;
    }
    const lessonOf = (search: string): string | null => new URLSearchParams(search).get("lesson");
    return (
      lessonOf(currentLocation.search) !== lessonOf(nextLocation.search) && session.state().project === null
    );
  });
  useEffect(() => {
    if (blocker.state !== "blocked") {
      return;
    }
    if (window.confirm(text.confirmDiscard)) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker, text.confirmDiscard]);

  const name = state?.project?.name ?? text.untitled;
  const labels = { saved: text.saved, changed: text.changed, saving: text.saving, error: text.notSaved };
  const statusText = state ? (state.project ? labels[state.status] : text.notSaved) : "";
  const isError = state?.status === "error";
  const isSaved = state?.project != null && state.status === "saved";
  const warning: CSSProperties = { color: "var(--color-text-warning)" };
  const error: CSSProperties = { color: "var(--color-text-error)" };
  const statusStyle = isError ? error : isSaved ? undefined : warning;
  const saveDisabled = state?.project != null && (state.status === "saved" || state.status === "saving");
  const dotVariant = isError ? "error" : isSaved ? "success" : "warning";

  const status = (
    <HStack gap={1.5} align="center">
      {statusText ? <StatusDot variant={dotVariant} label={statusText} /> : null}
      <Text type="supporting" color={isSaved ? "secondary" : undefined} style={statusStyle}>
        {statusText}
      </Text>
    </HStack>
  );

  return (
    <HStack gap={2} align="center">
      {state === null ? null : isError ? (
        <Tooltip content={fillIn(text.saveFailed, { error: describeProjectError(state.error, text) })}>
          {status}
        </Tooltip>
      ) : (
        status
      )}
      <DropdownMenu
        button={{
          label: name,
          variant: "secondary",
          size: "sm",
          icon: <Icon icon={FolderOpenIcon} size="xsm" />,
          isDisabled: session === null,
          tooltip: text.myProjects,
        }}
        alignment="end"
      >
        <DropdownMenuItem
          label={text.save}
          icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
          endContent={<Kbd keys="Ctrl+S" />}
          isDisabled={saveDisabled}
          onClick={() => void saveNow()}
        />
        <DropdownMenuItem
          label={text.myProjects}
          icon={<Icon icon={FolderOpenIcon} size="sm" />}
          onClick={() => dialogRef.current?.showList()}
        />
        <DropdownMenuDivider />
        <DropdownMenuItem
          label={text.newProject}
          icon={<Icon icon={DocumentPlusIcon} size="sm" />}
          onClick={() => void dialogRef.current?.startNew()}
        />
      </DropdownMenu>
      {session ? <ProjectsDialog ref={dialogRef} session={session} /> : null}
    </HStack>
  );
}
