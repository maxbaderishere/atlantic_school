// The picture of a project in the gallery. It is fetched with the access token and shown from memory.
// Without a picture (or until it comes) the sign of the project's language stands in its place.
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Center } from "@astryxdesign/core/Center";
import { Icon } from "@astryxdesign/core/Icon";
import { CommandLineIcon, PuzzlePieceIcon } from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import type { JSX } from "react";

import type { GalleryApi, GalleryCard } from "../../core/shared/gallery-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";

export interface GalleryPhotoProps {
  api: Pick<GalleryApi, "photo">;
  entry: Pick<GalleryCard, "id" | "title" | "language" | "has_photo">;
  /** Fills the frame and cuts the edges off (a card), or shows the whole picture. */
  fit?: "cover" | "contain";
}

export function GalleryPhoto({ api, entry, fit = "cover" }: GalleryPhotoProps): JSX.Element {
  const text = useText();
  const { id, has_photo: hasPhoto } = entry;
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPhoto) {
      return undefined;
    }
    let active = true;
    let created: string | null = null;
    api.photo(id).then(
      (blob) => {
        if (active) {
          created = URL.createObjectURL(blob);
          setUrl(created);
        }
      },
      () => {}, // no picture: the sign of the language stays
    );
    return () => {
      active = false;
      if (created !== null) {
        URL.revokeObjectURL(created);
      }
    };
  }, [api, id, hasPhoto]);

  return (
    <AspectRatio ratio={16 / 9} fit={fit}>
      {hasPhoto && url !== null ? (
        <img
          src={url}
          alt={fillIn(text.galleryPhotoAlt, { title: entry.title })}
          style={{ borderRadius: "var(--radius-inner)" }}
        />
      ) : (
        <Center
          height="100%"
          style={{ backgroundColor: "var(--color-background-muted)", borderRadius: "var(--radius-inner)" }}
        >
          <Icon
            icon={entry.language === "python" ? CommandLineIcon : PuzzlePieceIcon}
            size="lg"
            color="secondary"
          />
        </Center>
      )}
    </AspectRatio>
  );
}
