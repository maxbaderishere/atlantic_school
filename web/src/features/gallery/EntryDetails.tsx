// Everything a project of the gallery shows below its title: the same for a visitor and for the admin's check.
import { HStack } from "@astryxdesign/core/HStack";
import { Heading, Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import type { GalleryApi, GalleryEntry } from "../../core/shared/gallery-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";
import { GalleryPhoto } from "./GalleryPhoto.tsx";
import { LanguageToken } from "./LanguageToken.tsx";
import { ProjectView } from "./ProjectView.tsx";

export function EntryDetails({ api, entry }: { api: GalleryApi; entry: GalleryEntry }): JSX.Element {
  const text = useText();
  return (
    <VStack gap={4}>
      <HStack gap={2} align="center">
        <Text>{fillIn(text.galleryAuthor, { nick: entry.author_nick })}</Text>
        <LanguageToken language={entry.language} />
      </HStack>
      {entry.description ? (
        // The line breaks the author typed
        <Text style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{entry.description}</Text>
      ) : null}
      {entry.has_photo ? <GalleryPhoto api={api} entry={entry} fit="contain" /> : null}
      <VStack gap={2}>
        <Heading level={3} accessibilityLevel={2}>
          {text.galleryProgram}
        </Heading>
        <ProjectView entry={entry} />
      </VStack>
    </VStack>
  );
}
