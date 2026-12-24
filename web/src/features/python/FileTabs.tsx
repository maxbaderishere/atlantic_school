// File tabs and their actions, with documentation at the far end of the strip.
import { BookOpenIcon, CodeBracketIcon, PencilIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/Layout";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Section } from "@astryxdesign/core/Section";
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
  const compact = useMediaQuery("(max-width: 48rem)");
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
    <Section
      paddingInline={2}
      paddingBlock={2}
      dividers={["bottom"]}
      style={{ backgroundColor: "var(--color-background-muted)" }}
    >
      <HStack gap={1} align="center" wrap="wrap">
        <TabList
          role="tablist"
          size="lg"
          style={{ maxWidth: "100%" }}
          value={open}
          onChange={(name) => {
            editor.openFile(name);
          }}
        >
          {files.map((name) => (
            <Tab
              key={name}
              value={name}
              label={name}
              icon={<Icon icon={CodeBracketIcon} size="sm" color={name === open ? "accent" : "secondary"} />}
              style={
                name === open
                  ? {
                      backgroundColor: "var(--color-background-surface)",
                      color: "var(--color-text-accent)",
                      borderRadius: "var(--radius-element)",
                    }
                  : undefined
              }
            />
          ))}
        </TabList>
        <HStack gap={1} align="center" maxWidth="100%">
          {naming ? (
            <TextInput
              label={naming.kind === "new" ? text.newFile : text.renameFile}
              isLabelHidden
              size="md"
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
                tooltip={text.newFile}
                icon={<Icon icon={PlusIcon} size="sm" />}
                variant="ghost"
                size="md"
                onClick={() => {
                  startNaming({ kind: "new" });
                }}
              />
              {open !== ENTRY_FILE && (
                <>
                  <IconButton
                    label={text.renameFile}
                    tooltip={text.renameFile}
                    icon={<Icon icon={PencilIcon} size="sm" />}
                    variant="ghost"
                    size="md"
                    onClick={() => {
                      startNaming({ kind: "rename", name: open });
                    }}
                  />
                  <IconButton
                    label={text.deleteFile}
                    tooltip={text.deleteFile}
                    icon={<Icon icon={TrashIcon} size="sm" />}
                    variant="ghost"
                    size="md"
                    onClick={remove}
                  />
                </>
              )}
            </>
          )}
        </HStack>
        <Button
          label={text.docs}
          icon={<Icon icon={BookOpenIcon} size="sm" />}
          variant={isDocsOpen ? "reference" : "ghost"}
          size="md"
          isIconOnly={compact}
          tooltip={compact ? text.docs : undefined}
          aria-expanded={isDocsOpen}
          onClick={onToggleDocs}
          style={{ marginInlineStart: "auto" }}
        />
      </HStack>
    </Section>
  );
}
