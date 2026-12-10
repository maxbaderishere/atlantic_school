// The file tabs of the Python IDE. Was renderTabs and fileTab of static/js/editor.js.
import { HStack } from "@astryxdesign/core/Layout";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useCallback, useSyncExternalStore } from "react";
import type { JSX } from "react";

import type { PythonEditor } from "./python-editor.ts";

export function FileTabs({ editor }: { editor: PythonEditor }): JSX.Element {
  // Stable between renders, so React does not subscribe again on every redraw.
  const subscribe = useCallback((listener: () => void) => editor.subscribe(listener), [editor]);
  const getSnapshot = useCallback(() => editor.getSnapshot(), [editor]);
  const { files, open } = useSyncExternalStore(subscribe, getSnapshot);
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
