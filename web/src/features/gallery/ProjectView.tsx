// The program of a project to look at, not to change: the files of Python, or the blocks of McConstructor.
import { Banner } from "@astryxdesign/core/Banner";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { VStack } from "@astryxdesign/core/VStack";
import { Suspense, lazy } from "react";
import type { JSX } from "react";

import { ENTRY_FILE } from "../../core/protocol.ts";
import { readPythonProject } from "../../core/python-project.ts";
import type { GalleryEntry } from "../../core/shared/gallery-api.ts";
import { useText } from "../../shared/i18n.tsx";

// Blockly is a chunk of its own: only a project of blocks needs it
const BlocksPreview = lazy(() =>
  import("../blocks/BlocksPreview.tsx").then((module) => ({ default: module.BlocksPreview })),
);

const MAX_CODE_HEIGHT = 480;

/** The files with main.py, where the program starts, first; null when the data cannot be read. */
function filesOf(data: unknown): [name: string, code: string][] | null {
  try {
    return Object.entries(readPythonProject(data)).sort(
      ([a], [b]) => Number(b === ENTRY_FILE) - Number(a === ENTRY_FILE) || a.localeCompare(b),
    );
  } catch {
    return null;
  }
}

export function ProjectView({ entry }: { entry: Pick<GalleryEntry, "language" | "data"> }): JSX.Element {
  const text = useText();
  if (entry.language === "mcconstructor") {
    return (
      <Suspense fallback={null}>
        <BlocksPreview data={entry.data} />
      </Suspense>
    );
  }
  const files = filesOf(entry.data);
  if (!files) {
    return <Banner status="error" title={text.galleryUnreadable} />;
  }
  return (
    <VStack gap={3}>
      {files.map(([name, code]) => (
        <CodeBlock
          key={name}
          title={name}
          code={code}
          language="python"
          hasLanguageLabel={false}
          hasLineNumbers
          width="100%"
          maxHeight={MAX_CODE_HEIGHT}
        />
      ))}
    </VStack>
  );
}
