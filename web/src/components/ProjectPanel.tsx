// Project menu in the IDE header: the name of the open project, saving and the list of projects.
import { Button } from "@astryxdesign/core/Button";
import { DropdownMenu, DropdownMenuDivider, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { ArrowDownTrayIcon, DocumentPlusIcon, FolderOpenIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useRef } from "react";
import type { JSX } from "react";
import { useBlocker } from "react-router";

import { NeedsNameError } from "../core/shared/project-session.ts";
import type { ProjectSession, ProjectState } from "../core/shared/project-session.ts";
import { useText } from "../shared/i18n.tsx";
import { ProjectsDialog } from "./ProjectsDialog.tsx";
import type { ProjectsDialogHandle } from "./ProjectsDialog.tsx";
import type { StudentGallery } from "./SendToGalleryDialog.tsx";

export function ProjectPanel({
  session,
  state,
  gallery,
}: {
  session: ProjectSession | null;
  state: ProjectState | null;
  /** Where projects can be sent; without it there is no such button. */
  gallery?: StudentGallery;
}): JSX.Element {
  const text = useText();
  const compact = useMediaQuery("(max-width: 58rem)");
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
  const saveDisabled = state?.project != null && (state.status === "saved" || state.status === "saving");

  return (
    <HStack gap={2} align="center">
      <Button
        label={text.myProjects}
        variant="studio"
        icon={<Icon icon={FolderOpenIcon} size="sm" />}
        size="lg"
        isIconOnly={compact}
        tooltip={compact ? text.myProjects : undefined}
        isDisabled={session === null}
        onClick={() => dialogRef.current?.showList()}
      />
      <DropdownMenu
        button={{
          label: name,
          variant: "studio",
          size: "lg",
          style: { maxWidth: "clamp(8rem, 18vw, 19rem)" },
          isDisabled: session === null,
          tooltip: name,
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
      {session ? <ProjectsDialog ref={dialogRef} session={session} gallery={gallery} /> : null}
    </HStack>
  );
}
