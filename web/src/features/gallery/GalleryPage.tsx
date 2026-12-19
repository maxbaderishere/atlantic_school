// /gallery: the projects an admin approved, as cards. A card leads to the project.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, Layout, LayoutContent, LayoutHeader, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useEffect } from "react";
import type { JSX } from "react";

import { describeProjectError } from "../../components/project-errors.ts";
import { GALLERY_PAGE } from "../../core/shared/gallery-api.ts";
import type { GalleryApi, GalleryCard } from "../../core/shared/gallery-api.ts";
import { useText } from "../../shared/i18n.tsx";
import { RemoteView } from "../teacher/RemoteView.tsx";
import { GalleryPhoto } from "./GalleryPhoto.tsx";
import { LanguageToken } from "./LanguageToken.tsx";
import { useGalleryApi } from "./use-gallery-api.ts";
import { usePages } from "./use-pages.ts";

export function GalleryPage(): JSX.Element {
  const text = useText();
  const api = useGalleryApi();
  const { state, reload, isLoadingMore, moreError, loadMore } = usePages(api.list, GALLERY_PAGE);

  useEffect(() => {
    document.title = text.titleGallery;
  }, [text]);

  return (
    <Layout
      height="fill"
      contentWidth={1200}
      header={
        <LayoutHeader hasDivider>
          <VStack gap={1}>
            <Heading level={1}>{text.gallery}</Heading>
            <Text color="secondary">{text.gallerySubtitle}</Text>
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent role="main" padding={4}>
          <RemoteView state={state} reload={reload}>
            {({ items, hasMore }) =>
              items.length === 0 ? (
                <EmptyState title={text.galleryEmpty} description={text.galleryEmptyHint} headingLevel={2} />
              ) : (
                <VStack gap={4}>
                  <Grid columns={{ minWidth: 260 }} gap={4} width="100%">
                    {items.map((entry) => (
                      <ProjectCard key={entry.id} api={api} entry={entry} />
                    ))}
                  </Grid>
                  {moreError ? (
                    <Banner role="alert" status="error" title={describeProjectError(moreError, text)} />
                  ) : null}
                  {hasMore ? (
                    <HStack hAlign="center">
                      <Button
                        label={text.showMore}
                        isLoading={isLoadingMore}
                        onClick={() => void loadMore()}
                      />
                    </HStack>
                  ) : null}
                </VStack>
              )
            }
          </RemoteView>
        </LayoutContent>
      }
    />
  );
}

function ProjectCard({ api, entry }: { api: GalleryApi; entry: GalleryCard }): JSX.Element {
  return (
    <ClickableCard label={entry.title} href={`/gallery/${entry.id}`} padding={3} elevation="low">
      <VStack gap={3}>
        <GalleryPhoto api={api} entry={entry} />
        <VStack gap={1}>
          <Text weight="semibold" maxLines={2}>
            {entry.title}
          </Text>
          {entry.description ? (
            <Text type="supporting" color="secondary" maxLines={2}>
              {entry.description}
            </Text>
          ) : null}
        </VStack>
        <HStack gap={2} justify="between" align="center">
          <Text type="supporting">{entry.author_nick}</Text>
          <LanguageToken language={entry.language} />
        </HStack>
      </VStack>
    </ClickableCard>
  );
}
