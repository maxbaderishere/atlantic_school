// The "Documentation" panel of the Python IDE: the reference of mc on the left of the editor.
// A submodule is a drop-down ("mc.world"), its functions and classes are drop-downs inside it.
// Was static/js/ide/docs-panel.js. Texts go in as React text, never as HTML.
import { XMarkIcon } from "@heroicons/react/24/outline";
import { Badge } from "@astryxdesign/core/Badge";
import { Code } from "@astryxdesign/core/Code";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useEffect, useMemo, useState } from "react";
import type { JSX } from "react";

import type { McApi } from "../../core/ide/mc-api.ts";
import { mcReference } from "../../core/ide/reference.ts";
import type { RefEntry, RefSection } from "../../core/ide/reference.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";

export interface DocsPanelProps {
  /** The manifest of mc; PythonPage keeps one load for the page. */
  load: () => Promise<McApi>;
  onClose: () => void;
}

type Loaded = { state: "loading" } | { state: "failed"; error: string } | { state: "ready"; api: McApi };

export function DocsPanel({ load, onClose }: DocsPanelProps): JSX.Element {
  const { locale, text } = useLocale();
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  useEffect(() => {
    let isCurrent = true;
    load().then(
      (api) => {
        if (isCurrent) {
          setLoaded({ state: "ready", api });
        }
      },
      (error: unknown) => {
        if (isCurrent) {
          setLoaded({ state: "failed", error: String(error) });
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [load]);
  const sections = useMemo(
    () => (loaded.state === "ready" ? mcReference(loaded.api, locale) : []),
    [loaded, locale],
  );

  return (
    <VStack>
      <HStack>
        <Heading level={2}>{text.docsTitle}</Heading>
        <IconButton
          label={text.close}
          icon={<Icon icon={XMarkIcon} />}
          variant="ghost"
          size="sm"
          onClick={onClose}
        />
      </HStack>
      {loaded.state === "loading" && <Text>{text.docsLoading}</Text>}
      {loaded.state === "failed" && <Text>{fillIn(text.docsFailed, { error: loaded.error })}</Text>}
      {sections.map((section) => (
        <SectionView key={section.module} section={section} />
      ))}
    </VStack>
  );
}

function SectionView({ section }: { section: RefSection }): JSX.Element {
  return (
    <Collapsible
      defaultIsOpen={false}
      trigger={
        <HStack>
          <Code>{section.title}</Code>
          <Badge label={String(section.entries.length)} />
        </HStack>
      }
    >
      <VStack>
        <Text>{section.summary}</Text>
        {section.entries.map((entry) => (
          <EntryView key={`${entry.kind}:${entry.name}`} entry={entry} />
        ))}
      </VStack>
    </Collapsible>
  );
}

function EntryView({ entry }: { entry: RefEntry }): JSX.Element {
  const params = entry.params.filter((param) => param.text);
  return (
    <Collapsible defaultIsOpen={false} trigger={<Code>{entry.name}</Code>}>
      <VStack>
        {entry.signature && <Code>{entry.signature}</Code>}
        <Text>{entry.summary}</Text>
        {params.map((param) => (
          <HStack key={param.name}>
            <Code>{param.name}</Code>
            <Text>{param.text}</Text>
          </HStack>
        ))}
        {entry.members.map((member) => (
          <HStack key={member.name}>
            <Code>{member.signature ?? member.name}</Code>
            <Text>{member.text}</Text>
          </HStack>
        ))}
      </VStack>
    </Collapsible>
  );
}
