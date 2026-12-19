// What a project of the gallery is written in; the colours are those of the two modes on the home page.
import { Token } from "@astryxdesign/core/Token";
import type { JSX } from "react";

import type { GalleryCard } from "../../core/shared/gallery-api.ts";

export function LanguageToken({ language }: { language: GalleryCard["language"] }): JSX.Element {
  return language === "python" ? (
    <Token label="Python" color="blue" size="sm" />
  ) : (
    <Token label="McConstructor" color="green" size="sm" />
  );
}
