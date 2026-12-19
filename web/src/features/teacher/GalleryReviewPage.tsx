// /teacher/gallery (admins only): the projects students sent to the gallery. The admin opens one, reads
// the program and publishes or rejects it; a published one can be taken down later.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useState } from "react";
import type { JSX } from "react";

import { describeProjectError } from "../../components/project-errors.ts";
import { REVIEW_PAGE } from "../../core/shared/gallery-api.ts";
import type { GalleryApi, GalleryStatus, ReviewedEntry } from "../../core/shared/gallery-api.ts";
import { useLocale, useText } from "../../shared/i18n.tsx";
import { LanguageToken } from "../gallery/LanguageToken.tsx";
import { useGalleryApi } from "../gallery/use-gallery-api.ts";
import { usePages } from "../gallery/use-pages.ts";
import { GalleryReviewDialog } from "./GalleryReviewDialog.tsx";
import { RemoteView } from "./RemoteView.tsx";

export function GalleryReviewPage(): JSX.Element {
  const text = useText();
  const api = useGalleryApi();
  const [status, setStatus] = useState<GalleryStatus>("pending");

  return (
    <VStack gap={4}>
      <HStack>
        <SegmentedControl
          label={text.reviewShow}
          value={status}
          onChange={(value) => setStatus(value as GalleryStatus)}
        >
          <SegmentedControlItem value="pending" label={text.galleryPending} />
          <SegmentedControlItem value="approved" label={text.galleryApproved} />
          <SegmentedControlItem value="rejected" label={text.galleryRejected} />
        </SegmentedControl>
      </HStack>
      {/* A list of its own per state: the old one must not stay under the new tab while it loads */}
      <EntryList key={status} api={api} status={status} />
    </VStack>
  );
}

function EntryList({ api, status }: { api: GalleryApi; status: GalleryStatus }): JSX.Element {
  const { locale, text } = useLocale();
  const loadPage = useCallback((offset: number) => api.forReview(status, offset), [api, status]);
  const { state, reload, isLoadingMore, moreError, loadMore, remove } = usePages(loadPage, REVIEW_PAGE);
  const [opened, setOpened] = useState<ReviewedEntry | null>(null);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" });

  return (
    <RemoteView state={state} reload={reload}>
      {({ items, hasMore }) => (
        <VStack gap={4}>
          {items.length === 0 && !hasMore ? <EmptyState title={text.reviewEmpty} isCompact /> : null}
          <List hasDividers>
            {items.map((entry) => (
              <ListItem
                key={entry.id}
                label={entry.title}
                description={`${entry.author_nick} · ${date.format(new Date(entry.submitted_at))}`}
                endContent={<LanguageToken language={entry.language} />}
                onClick={() => setOpened(entry)}
              />
            ))}
          </List>
          {moreError ? (
            <Banner role="alert" status="error" title={describeProjectError(moreError, text)} />
          ) : null}
          {hasMore ? (
            <HStack hAlign="center">
              <Button label={text.showMore} isLoading={isLoadingMore} onClick={() => void loadMore()} />
            </HStack>
          ) : null}
          {opened ? (
            <GalleryReviewDialog
              api={api}
              entry={opened}
              onClose={() => setOpened(null)}
              onDecided={() => {
                remove(opened.id);
                setOpened(null);
              }}
              onOutdated={() => {
                setOpened(null);
                reload();
              }}
            />
          ) : null}
        </VStack>
      )}
    </RemoteView>
  );
}
