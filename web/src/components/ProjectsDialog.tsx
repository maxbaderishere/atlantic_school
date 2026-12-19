// The "My projects" dialog: clean project manager modal with inline create/rename section and scrollable
// list. A project can be sent to the gallery from here; its line says where it is in the check.
import { DocumentPlusIcon, DocumentTextIcon, PencilIcon, TrashIcon } from "@heroicons/react/24/outline";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { List, ListItem } from "@astryxdesign/core/List";
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { FormEvent, JSX, Ref } from "react";

import type { GalleryStatus, ReviewedEntry } from "../core/shared/gallery-api.ts";
import type { ProjectSession } from "../core/shared/project-session.ts";
import type { ProjectSummary } from "../core/shared/projects-api.ts";
import { fillIn } from "../core/shared/ui-text.ts";
import type { UiText } from "../core/shared/ui-text.ts";
import { useLocale } from "../shared/i18n.tsx";
import { describeProjectError } from "./project-errors.ts";
import { SendToGalleryDialog } from "./SendToGalleryDialog.tsx";
import type { StudentGallery } from "./SendToGalleryDialog.tsx";

export interface ProjectsDialogHandle {
  /** "My projects": the list, without the name form. */
  showList(): void;
  /** Work that was never saved: the name form for saving it, over the list. */
  askCreateName(): void;
  /** "New project": asks before losing unsaved work, then starts a new one. */
  startNew(): Promise<void>;
  isOpen(): boolean;
}

export interface ProjectsDialogProps {
  session: ProjectSession;
  /** Where projects can be sent; without it there is no such button. */
  gallery?: StudentGallery;
  ref?: Ref<ProjectsDialogHandle>;
}

const GALLERY_STATUS: Record<GalleryStatus, (text: UiText) => string> = {
  pending: (text) => text.galleryPending,
  approved: (text) => text.galleryApproved,
  rejected: (text) => text.galleryRejected,
};

type Naming = { kind: "create" } | { kind: "rename"; id: number } | null;

export function ProjectsDialog({ session, gallery, ref }: ProjectsDialogProps): JSX.Element {
  const { locale, text } = useLocale();
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState<Naming>(null);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [listError, setListError] = useState("");
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  /** What was sent to the gallery, by project; null while it is not known: then nothing can be sent. */
  const [sent, setSent] = useState<ReadonlyMap<number, ReviewedEntry> | null>(null);
  const [sending, setSending] = useState<ProjectSummary | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [nameAsked, setNameAsked] = useState(0);

  useEffect(() => {
    if (nameAsked > 0) {
      nameInput.current?.focus();
      nameInput.current?.select();
    }
  }, [nameAsked]);

  const formatDate = (iso: string): string => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
  };

  const attempt = async (action: () => Promise<unknown>, showError = setListError): Promise<boolean> => {
    showError("");
    try {
      await action();
      return true;
    } catch (err) {
      showError(describeProjectError(err, text));
      return false;
    }
  };

  const mayDiscard = (): boolean =>
    session.state().project !== null || !session.hasUnsavedWork() || window.confirm(text.confirmDiscard);

  const refreshGallery = useCallback(async (): Promise<void> => {
    try {
      const entries = (await gallery?.mine()) ?? null;
      setSent(entries && new Map(entries.map((entry) => [entry.project_id, entry])));
    } catch {
      setSent(null); // the projects work without the gallery
    }
  }, [gallery]);

  const refreshList = useCallback(async (): Promise<void> => {
    setProjects(null);
    setListError("");
    void refreshGallery();
    try {
      setProjects(await session.list());
    } catch (err) {
      setListError(describeProjectError(err, text));
    }
  }, [session, text, refreshGallery]);

  const hideName = (): void => setNaming(null);

  const showDialog = (): void => {
    hideName();
    setOpen(true);
    void refreshList();
  };

  const askName = (what: Exclude<Naming, null>, initial = ""): void => {
    setNaming(what);
    setName(initial);
    setNameError("");
    setNameAsked((count) => count + 1);
    if (!open) {
      setOpen(true);
      void refreshList();
    }
  };

  const openProject = async (id: number): Promise<void> => {
    if (id === session.state().project?.id || !mayDiscard()) {
      return;
    }
    if (await attempt(() => session.open(id))) {
      setOpen(false);
    }
  };

  const removeProject = async (project: ProjectSummary): Promise<void> => {
    const question = sent?.has(project.id) ? text.confirmDeletePublished : text.confirmDelete;
    if (!window.confirm(fillIn(question, { name: project.name }))) {
      return;
    }
    await attempt(() => session.remove(project.id));
    await refreshList();
  };

  const startNew = async (): Promise<void> => {
    if (mayDiscard() && (await attempt(() => session.newProject()))) {
      setOpen(false);
    }
  };

  useImperativeHandle(ref, () => ({
    showList: showDialog,
    askCreateName: () => askName({ kind: "create" }),
    startNew,
    isOpen: () => open,
  }));

  const submitName = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !naming) {
      return;
    }
    const what = naming;
    const done = await attempt(
      () => (what.kind === "create" ? session.saveAs(trimmed) : session.rename(what.id, trimmed)),
      setNameError,
    );
    if (!done) {
      return;
    }
    hideName();
    if (what.kind === "create") {
      setOpen(false);
    } else {
      await refreshList();
    }
  };

  const openId = session.state().project?.id;

  const describe = (project: ProjectSummary): string => {
    const entry = sent?.get(project.id);
    const date = formatDate(project.updated_at);
    // the status first: what does not fit on a phone is cut at the end
    return entry ? `${GALLERY_STATUS[entry.status](text)} · ${date}` : date;
  };

  return (
    <Dialog isOpen={open} onOpenChange={setOpen} purpose="form" width={560}>
      <DialogHeader
        title={text.myProjects}
        onOpenChange={setOpen}
        endContent={
          <Button
            variant="primary"
            size="sm"
            icon={<Icon icon={DocumentPlusIcon} size="xsm" />}
            label={text.newProject}
            onClick={() => void startNew()}
          />
        }
      />
      <VStack gap={3} padding={4}>
        {naming ? (
          <Section variant="muted" padding={3} dividers={["top", "bottom"]}>
            <form onSubmit={(event) => void submitName(event)}>
              <VStack gap={2}>
                <TextInput
                  label={text.projectName}
                  placeholder={text.projectName}
                  autoComplete="off"
                  ref={nameInput}
                  value={name}
                  onChange={(value) => setName(value.slice(0, 64))}
                />
                <HStack gap={2}>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    label={naming.kind === "create" ? text.save : text.rename}
                  />
                  <Button label={text.cancel} variant="ghost" size="sm" onClick={hideName} />
                </HStack>
                {nameError ? <Banner role="alert" status="error" title={nameError} /> : null}
              </VStack>
            </form>
          </Section>
        ) : null}
        {listError ? <Banner role="alert" status="error" title={listError} /> : null}
        {projects === null ? null : projects.length === 0 ? (
          <Section variant="muted" padding={6}>
            <VStack gap={2} hAlign="center">
              <Icon icon={DocumentTextIcon} size="lg" color="secondary" />
              <Text color="secondary" justify="center">
                {text.noProjects}
              </Text>
            </VStack>
          </Section>
        ) : (
          <>
            <Divider variant="subtle" />
            <ScrollableArea label={text.myProjects} height={projects.length > 5 ? 320 : undefined}>
              <List>
                {projects.map((project) => (
                  <ListItem
                    key={project.id}
                    label={project.name}
                    description={describe(project)}
                    startContent={<Icon icon={DocumentTextIcon} size="sm" color="secondary" />}
                    onClick={() => void openProject(project.id)}
                    isSelected={project.id === openId}
                    endContent={
                      <HStack gap={1}>
                        {sent ? (
                          <Button
                            label={text.gallerySend}
                            size="sm"
                            variant="secondary"
                            onClick={() => setSending(project)}
                          />
                        ) : null}
                        <IconButton
                          label={text.rename}
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={PencilIcon} size="xsm" />}
                          onClick={() => askName({ kind: "rename", id: project.id }, project.name)}
                        />
                        <IconButton
                          label={text.delete}
                          size="sm"
                          icon={<Icon icon={TrashIcon} size="xsm" />}
                          variant="destructive"
                          onClick={() => void removeProject(project)}
                        />
                      </HStack>
                    }
                  />
                ))}
              </List>
            </ScrollableArea>
          </>
        )}
      </VStack>
      {gallery && sending ? (
        <SendToGalleryDialog
          gallery={gallery}
          project={sending}
          entry={sent?.get(sending.id) ?? null}
          beforeSend={async () => {
            if (sending.id === session.state().project?.id) {
              await session.save();
            }
          }}
          onClose={() => setSending(null)}
          onChanged={() => {
            setSending(null);
            void refreshGallery();
          }}
        />
      ) : null}
    </Dialog>
  );
}
