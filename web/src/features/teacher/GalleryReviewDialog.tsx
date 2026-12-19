// One project sent to the gallery, as the admin checks it: what visitors will see, and the decision.
// The buttons appear only when the project has loaded, not before; the revision of the entry
// goes with the decision, and the server refuses it when the student has sent a new version meanwhile.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useState } from "react";
import type { JSX } from "react";

import { describeProjectError } from "../../components/project-errors.ts";
import type { GalleryApi, ReviewBody, ReviewedEntry } from "../../core/shared/gallery-api.ts";
import { ProjectsApiError } from "../../core/shared/projects-api.ts";
import { useText } from "../../shared/i18n.tsx";
import { EntryDetails } from "../gallery/EntryDetails.tsx";
import { RemoteView } from "./RemoteView.tsx";
import { useRemote } from "./use-remote.ts";

const MAX_NOTE = 500;

export interface GalleryReviewDialogProps {
  api: GalleryApi;
  entry: ReviewedEntry;
  onClose: () => void;
  /** The server took the decision: the entry left its list. */
  onDecided: () => void;
  /** The dialog closes after the entry turned out to have changed: the list must load again. */
  onOutdated: () => void;
}

export function GalleryReviewDialog({
  api,
  entry,
  onClose,
  onDecided,
  onOutdated,
}: GalleryReviewDialogProps): JSX.Element {
  const text = useText();
  const load = useCallback(() => api.open(entry.id), [api, entry.id]);
  const { state, reload } = useRemote(load);
  const [note, setNote] = useState(entry.note ?? "");
  const [error, setError] = useState("");
  const [isOutdated, setOutdated] = useState(false);
  const [busy, setBusy] = useState<ReviewBody["status"] | null>(null);

  const close = isOutdated ? onOutdated : onClose;

  const decide = async (status: ReviewBody["status"]): Promise<void> => {
    setError("");
    setBusy(status);
    try {
      await api.review(entry.id, { status, revision: entry.revision, note: note.trim() });
      onDecided();
    } catch (err) {
      setError(describeProjectError(err, text));
      setOutdated(err instanceof ProjectsApiError && (err.status === 409 || err.status === 404));
      setBusy(null);
    }
  };

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => (open ? undefined : close())}
      purpose="form"
      width={900}
      maxHeight="90dvh"
    >
      <DialogHeader title={entry.title} onOpenChange={(open) => (open ? undefined : close())} />
      <VStack
        as="section"
        aria-label={entry.title}
        tabIndex={0}
        gap={4}
        padding={4}
        style={{ minHeight: 0, overflowY: "auto" }}
      >
        <RemoteView state={state} reload={reload}>
          {(opened) => (
            <VStack gap={4}>
              <EntryDetails api={api} entry={opened} />
              <TextArea
                label={text.reviewNote}
                description={text.reviewNoteHint}
                isOptional
                rows={2}
                value={note}
                onChange={(value) => setNote(value.slice(0, MAX_NOTE))}
              />
              {error ? <Banner role="alert" status="error" title={error} /> : null}
              <HStack gap={2} hAlign="end">
                {entry.status === "rejected" ? null : (
                  <Button
                    label={entry.status === "approved" ? text.reviewTakeDown : text.reviewReject}
                    variant="destructive"
                    isLoading={busy === "rejected"}
                    isDisabled={isOutdated || busy !== null}
                    onClick={() => void decide("rejected")}
                  />
                )}
                {entry.status === "approved" ? null : (
                  <Button
                    label={text.reviewApprove}
                    variant="primary"
                    isLoading={busy === "approved"}
                    isDisabled={isOutdated || busy !== null}
                    onClick={() => void decide("approved")}
                  />
                )}
              </HStack>
            </VStack>
          )}
        </RemoteView>
      </VStack>
    </Dialog>
  );
}
