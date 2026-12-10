// The file tabs of the Python IDE. Was renderTabs, fileTab, commitName and nameField of static/js/editor.js.
import { BookOpenIcon, PencilIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { HStack } from "@astryxdesign/core/Layout";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useCallback, useState, useSyncExternalStore } from "react";
import type { JSX } from "react";

import { ENTRY_FILE } from "../../core/protocol.ts";
import type { FileNameCheck } from "../../core/python-project.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import type { PythonEditor } from "./python-editor.ts";

/** The name being typed: for a new file, or a new name of the open file. */
type Naming = { kind: "new" } | { kind: "rename"; name: string } | null;

export interface FileTabsProps {
  editor: PythonEditor;
  isDocsOpen: boolean;
  onToggleDocs: () => void;
}

export function FileTabs({ editor, isDocsOpen, onToggleDocs }: FileTabsProps): JSX.Element {
  const { text } = useLocale();
  // Stable between renders, so React does not subscribe again on every redraw.
  const subscribe = useCallback((listener: () => void) => editor.subscribe(listener), [editor]);
  const getSnapshot = useCallback(() => editor.getSnapshot(), [editor]);
  const { files, open, maxFiles } = useSyncExternalStore(subscribe, getSnapshot);
  const [naming, setNaming] = useState<Naming>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");

  const startNaming = (next: Exclude<Naming, null>): void => {
    setNaming(next);
    setTyped(next.kind === "rename" ? next.name : "");
    setError("");
  };

  const stopNaming = (): void => {
    setNaming(null);
    setError("");
  };

  const describe = (check: Exclude<FileNameCheck, { name: string }>): string => {
    switch (check.error) {
      case "reserved":
        return fillIn(text.fileNameReserved, { module: check.module });
      case "exists":
        return text.fileExists;
      case "too_many":
        return fillIn(text.tooManyFiles, { max: maxFiles });
      case "entry":
        return text.entryFileFixed;
      default:
        return text.fileNameBad;
    }
  };

  /** Uses the typed name; a bad one keeps the field open and says why. */
  const commit = (): void => {
    if (!naming) {
      return;
    }
    const check = naming.kind === "new" ? editor.addFile(typed) : editor.renameFile(naming.name, typed);
    if ("error" in check) {
      setError(describe(check));
      return;
    }
    stopNaming();
  };

  const remove = (): void => {
    if (window.confirm(fillIn(text.confirmDeleteFile, { name: open }))) {
      editor.deleteFile(open);
    }
  };

  return (
    <HStack>
      <IconButton
        label={text.docs}
        icon={<Icon icon={BookOpenIcon} />}
        variant={isDocsOpen ? "secondary" : "ghost"}
        size="sm"
        aria-expanded={isDocsOpen}
        onClick={onToggleDocs}
      />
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
      {naming ? (
        <TextInput
          label={naming.kind === "new" ? text.newFile : text.renameFile}
          isLabelHidden
          size="sm"
          value={typed}
          placeholder={text.fileNamePlaceholder}
          hasAutoFocus
          hasSpellCheck={false}
          autoComplete="off"
          status={error ? { type: "error", message: error } : undefined}
          onChange={(value) => {
            setTyped(value);
          }}
          onEnter={commit}
          onBlur={stopNaming}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              stopNaming();
            }
          }}
        />
      ) : (
        <>
          <IconButton
            label={text.newFile}
            icon={<Icon icon={PlusIcon} />}
            variant="ghost"
            size="sm"
            onClick={() => {
              startNaming({ kind: "new" });
            }}
          />
          {open !== ENTRY_FILE && (
            <>
              <IconButton
                label={text.renameFile}
                icon={<Icon icon={PencilIcon} />}
                variant="ghost"
                size="sm"
                onClick={() => {
                  startNaming({ kind: "rename", name: open });
                }}
              />
              <IconButton
                label={text.deleteFile}
                icon={<Icon icon={TrashIcon} />}
                variant="ghost"
                size="sm"
                onClick={remove}
              />
            </>
          )}
        </>
      )}
    </HStack>
  );
}
