// The form that sends a saved project to the gallery: a title, a description and a picture. A project
// sent before can be sent again (it goes through the check anew) or taken out of the gallery.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { FileInput } from "@astryxdesign/core/FileInput";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { FormEvent, JSX } from "react";

import type { GalleryApi, GallerySubmission, ReviewedEntry } from "../core/shared/gallery-api.ts";
import { PhotoError, preparePhoto } from "../core/shared/photo.ts";
import type { ProjectSummary } from "../core/shared/projects-api.ts";
import { fillIn } from "../core/shared/ui-text.ts";
import type { UiText } from "../core/shared/ui-text.ts";
import { GalleryPhoto } from "../features/gallery/GalleryPhoto.tsx";
import { useText } from "../shared/i18n.tsx";
import { describeProjectError } from "./project-errors.ts";

/** What a student does with the gallery in "My projects". */
export type StudentGallery = Pick<GalleryApi, "mine" | "submit" | "withdraw" | "photo">;

const MAX_TITLE = 64;
const MAX_DESCRIPTION = 1000;

export interface SendToGalleryDialogProps {
  gallery: StudentGallery;
  project: ProjectSummary;
  /** What was sent of this project before; null: nothing. */
  entry: ReviewedEntry | null;
  /** Saves what is not saved yet: the server sends the saved project. */
  beforeSend: () => Promise<void>;
  onClose: () => void;
  /** The project was sent or taken out. */
  onChanged: () => void;
}

/** Where the project is in the check, and what sending it again does. */
function StatusBanner({ entry, text }: { entry: ReviewedEntry; text: UiText }): JSX.Element {
  switch (entry.status) {
    case "pending":
      return <Banner status="info" title={text.galleryPending} description={text.galleryPendingHint} />;
    case "approved":
      return <Banner status="success" title={text.galleryApproved} description={text.galleryApprovedHint} />;
    case "rejected":
      return (
        <Banner
          status="warning"
          title={text.galleryRejectedHint}
          description={entry.note ? <Text style={{ whiteSpace: "pre-wrap" }}>{entry.note}</Text> : undefined}
        />
      );
  }
}

export function SendToGalleryDialog({
  gallery,
  project,
  entry,
  beforeSend,
  onClose,
  onChanged,
}: SendToGalleryDialogProps): JSX.Element {
  const text = useText();
  const showToast = useToast();
  const [title, setTitle] = useState(entry?.title ?? project.name);
  const [description, setDescription] = useState(entry?.description ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [keepsPhoto, setKeepsPhoto] = useState(entry?.has_photo ?? false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"send" | "withdraw" | null>(null);

  const attempt = async (what: "send" | "withdraw", action: () => Promise<void>): Promise<void> => {
    setError("");
    setBusy(what);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(err instanceof PhotoError ? text.galleryPhotoBad : describeProjectError(err, text));
      setBusy(null);
    }
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (!title.trim()) {
      setError(text.galleryTitleEmpty);
      return;
    }
    void attempt("send", async () => {
      const body: GallerySubmission = { title: title.trim(), description: description.trim() };
      if (file) {
        body.photo = await preparePhoto(file);
      } else if (entry?.has_photo && !keepsPhoto) {
        body.photo = null;
      }
      await beforeSend();
      await gallery.submit(project.id, body);
      showToast({ body: text.gallerySent });
    });
  };

  const withdraw = (): void => {
    if (!window.confirm(text.galleryWithdrawConfirm)) {
      return;
    }
    void attempt("withdraw", async () => {
      await gallery.withdraw(project.id);
      showToast({ body: text.galleryWithdrawn });
    });
  };

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => (open ? undefined : onClose())}
      purpose="form"
      width={520}
      maxHeight="90dvh"
    >
      <DialogHeader
        title={fillIn(text.gallerySendTitle, { name: project.name })}
        onOpenChange={(open) => (open ? undefined : onClose())}
      />
      <form onSubmit={submit}>
        <VStack gap={4} padding={4}>
          {entry ? <StatusBanner entry={entry} text={text} /> : null}
          <TextInput
            label={text.projectName}
            autoComplete="off"
            hasAutoFocus
            value={title}
            onChange={(value) => setTitle(value.slice(0, MAX_TITLE))}
          />
          <TextArea
            label={text.galleryDescription}
            description={text.galleryDescriptionHint}
            isOptional
            value={description}
            onChange={(value) => setDescription(value.slice(0, MAX_DESCRIPTION))}
          />
          {entry && keepsPhoto && !file ? (
            <VStack gap={2}>
              <GalleryPhoto api={gallery} entry={entry} fit="contain" />
              <HStack>
                <Button
                  label={text.galleryPhotoRemove}
                  variant="secondary"
                  size="sm"
                  onClick={() => setKeepsPhoto(false)}
                />
              </HStack>
            </VStack>
          ) : null}
          <FileInput
            label={text.galleryPhoto}
            description={text.galleryPhotoHint}
            isOptional
            accept="image/png,image/jpeg,image/webp"
            value={file}
            onChange={(chosen) => setFile(Array.isArray(chosen) ? (chosen[0] ?? null) : chosen)}
          />
          <Text type="supporting" color="secondary">
            {text.gallerySendHint}
          </Text>
          {error ? <Banner role="alert" status="error" title={error} /> : null}
          <HStack gap={2} hAlign="end" wrap="wrap">
            {entry ? (
              <Button
                label={text.galleryWithdraw}
                variant="ghost"
                isLoading={busy === "withdraw"}
                isDisabled={busy !== null}
                onClick={withdraw}
              />
            ) : null}
            <Button
              type="submit"
              variant="primary"
              label={text.gallerySubmit}
              isLoading={busy === "send"}
              isDisabled={busy !== null}
            />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
