// The blocks of a saved McConstructor project to look at: they cannot be moved or changed.
import { Banner } from "@astryxdesign/core/Banner";
import { useEffect, useRef, useState } from "react";
import type { JSX } from "react";

import { BLOCKLY_MEDIA_URL } from "../../core/config.ts";
import { readProject } from "../../core/constructor/project.ts";
import { loadBlockFont, openPreview } from "../../core/constructor/workspace.ts";
import type { OpenWorkspace } from "../../core/constructor/workspace.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { KIT, applyLocale } from "./blockly-kit.ts";

export function BlocksPreview({ data }: { data: unknown }): JSX.Element {
  const { locale, text } = useLocale();
  const container = useRef<HTMLElement>(null);
  const [isBroken, setBroken] = useState(false);

  useEffect(() => {
    let active = true;
    let opened: OpenWorkspace | null = null;
    // Blockly measures the text of blocks once: their font must be there first
    void loadBlockFont().then(() => {
      if (!active || !container.current) {
        return;
      }
      try {
        applyLocale(KIT, locale);
        opened = openPreview(KIT.Blockly, container.current, {
          media: BLOCKLY_MEDIA_URL,
          state: readProject(data).workspace,
        });
      } catch {
        setBroken(true);
      }
    });
    return () => {
      active = false;
      opened?.dispose();
    };
  }, [data, locale]);

  if (isBroken) {
    return <Banner status="error" title={text.galleryUnreadable} />;
  }
  // Blockly needs a DOM element to fill; Astryx has no such component
  return <section ref={container} aria-label={text.galleryProgram} style={{ height: "min(60vh, 32rem)" }} />;
}
