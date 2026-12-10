// The file tabs of the Python IDE. Was renderTabs and fileTab of static/js/editor.js.
import { HStack } from "@astryxdesign/core/Layout";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useSyncExternalStore } from "react";
import type { JSX } from "react";

import type { PythonEditor } from "./python-editor.ts";

export function FileTabs({ editor }: { editor: PythonEditor }): JSX.Element {
  const { files, open } = useSyncExternalStore(
    (listener) => editor.subscribe(listener),
    () => editor.getSnapshot(),
  );
  return (
    <HStack>
      <TabList
        role="tablist"
        size="sm"
        value={open}
        onChange={(name) => {
          editor.openFile(name);
        }}
      >
        {files.map((name) => (
          <Tab key={name} value={name} label={name} />
        ))}
      </TabList>
    </HStack>
  );
}
