// /gallery/:entryId: one project of the gallery with its description, picture and program.
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, Layout, LayoutContent, LayoutHeader, VStack } from "@astryxdesign/core/Layout";
import { Heading } from "@astryxdesign/core/Text";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect } from "react";
import type { JSX } from "react";
import { useParams } from "react-router";

import { ProjectsApiError } from "../../core/shared/projects-api.ts";
import { useText } from "../../shared/i18n.tsx";
import { RemoteView } from "../teacher/RemoteView.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { EntryDetails } from "./EntryDetails.tsx";
import { useGalleryApi } from "./use-gallery-api.ts";

/** A wrong address, or a project that is not (or no longer) in the gallery: 404 or 422. */
function isMissing(error: unknown): boolean {
  return error instanceof ProjectsApiError && (error.status === 404 || error.status === 422);
}

export function GalleryEntryPage(): JSX.Element {
  const text = useText();
  const api = useGalleryApi();
  const { entryId } = useParams();
  const load = useCallback(() => api.open(Number(entryId)), [api, entryId]);
  const { state, reload } = useRemote(load);
  const title = state.status === "ready" ? state.data.title : null;

  useEffect(() => {
    document.title = title === null ? text.titleGallery : `${title} — Atlantic School`;
  }, [text, title]);

  return (
    <Layout
      height="fill"
      contentWidth={960}
      header={
        <LayoutHeader hasDivider>
          <VStack gap={2}>
            <HStack>
              <Button
                label={text.gallery}
                href="/gallery"
                variant="ghost"
                size="sm"
                icon={<Icon icon={ArrowLeftIcon} size="xsm" />}
              />
            </HStack>
            {title === null ? null : <Heading level={1}>{title}</Heading>}
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent role="main" padding={4}>
          {state.status === "failed" && isMissing(state.error) ? (
            <EmptyState title={text.galleryNotFound} headingLevel={1} />
          ) : (
            <RemoteView state={state} reload={reload}>
              {(entry) => <EntryDetails api={api} entry={entry} />}
            </RemoteView>
          )}
        </LayoutContent>
      }
    />
  );
}
