// The project in the top bar: its name opens a menu (Save, My projects, New project); next to it, the save status.
import { DropdownMenu, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { HStack } from "@astryxdesign/core/HStack";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Text } from "@astryxdesign/core/Text";
import { Tooltip } from "@astryxdesign/core/Tooltip";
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
      // other failures: the status turns red and says why
    }
  }, [session]);

  useEffect(() => {
    if (!session) {
      return undefined;
    }
    // Capture: before the editor sees the keys. event.code: the key "S" in any layout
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
        event.returnValue = ""; // older browsers ask only with this
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [session, saveNow]);

  // A link inside the app leaves the page too: ask like beforeunload does (same page: no question).
  // A change of the lesson replaces a program without a name: one question for it as well.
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
  // the text variant: the plain warning yellow does not read on the light theme
  const warning: CSSProperties = { color: "var(--color-text-warning)" };
  const error: CSSProperties = { color: "var(--color-error)" };
  const statusStyle = isError ? error : isSaved ? undefined : warning;
  const saveDisabled = state?.project != null && (state.status === "saved" || state.status === "saving");

  const status = (
    <Text type="supporting" color={isSaved ? "secondary" : undefined} style={statusStyle}>
      {statusText}
    </Text>
  );

  return (
    <HStack gap={2} align="center">
      <DropdownMenu
        button={{ label: name, variant: "ghost", isDisabled: session === null, tooltip: text.myProjects }}
      >
        <DropdownMenuItem
          label={text.save}
          endContent={<Kbd keys="Ctrl+S" />}
          isDisabled={saveDisabled}
          onClick={() => void saveNow()}
        />
        <DropdownMenuItem label={text.myProjects} onClick={() => dialogRef.current?.showList()} />
        <DropdownMenuItem label={text.newProject} onClick={() => void dialogRef.current?.startNew()} />
      </DropdownMenu>
      {state === null ? null : isError ? (
        <Tooltip content={fillIn(text.saveFailed, { error: describeProjectError(state.error, text) })}>
          {status}
        </Tooltip>
      ) : (
        status
      )}
      {session ? <ProjectsDialog ref={dialogRef} session={session} /> : null}
    </HStack>
  );
}
