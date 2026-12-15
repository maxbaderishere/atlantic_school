// Documentation sidebar for the Python IDE: searchable mc module reference with collapsible entries.
import { BookOpenIcon, MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Code } from "@astryxdesign/core/Code";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack, Stack, StackItem, VStack } from "@astryxdesign/core/Layout";
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Section } from "@astryxdesign/core/Section";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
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
  const [query, setQuery] = useState("");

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

  const normalized = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!normalized) {
      return sections;
    }
    return sections
      .map((section) => {
        if (section.title.toLowerCase().includes(normalized)) {
          return section;
        }
        const entries = section.entries.filter(
          (entry) =>
            entry.name.toLowerCase().includes(normalized) ||
            entry.summary.toLowerCase().includes(normalized) ||
            (entry.signature?.toLowerCase().includes(normalized) ?? false),
        );
        return entries.length > 0 ? { ...section, entries } : null;
      })
      .filter((section): section is RefSection => section !== null);
  }, [sections, normalized]);

  return (
    <Stack direction="vertical" height="100%">
      <Section variant="section" paddingInline={3} paddingBlock={3} dividers={["bottom"]}>
        <VStack gap={2}>
          <HStack justify="between" align="center">
            <HStack gap={2} align="center">
              <Icon icon={BookOpenIcon} size="sm" color="accent" />
              <Heading level={2}>{text.docsTitle}</Heading>
            </HStack>
            <IconButton
              label={text.close}
              icon={<Icon icon={XMarkIcon} size="sm" />}
              variant="ghost"
              size="sm"
              onClick={onClose}
            />
          </HStack>
          {loaded.state === "ready" ? (
            <TextInput
              label={text.docsSearchPlaceholder}
              isLabelHidden
              size="sm"
              placeholder={text.docsSearchPlaceholder}
              startIcon={<Icon icon={MagnifyingGlassIcon} size="xsm" color="secondary" />}
              hasClear
              value={query}
              onChange={setQuery}
            />
          ) : null}
        </VStack>
      </Section>

      <StackItem size="fill">
        <ScrollableArea label={text.docsTitle} height="100%" padding={3}>
          <VStack gap={2}>
            {loaded.state === "loading" && (
              <HStack gap={2} align="center" padding={2}>
                <Spinner size="sm" aria-label={text.docsLoading} />
                <Text color="secondary">{text.docsLoading}</Text>
              </HStack>
            )}
            {loaded.state === "failed" && (
              <Banner status="error" title={fillIn(text.docsFailed, { error: loaded.error })} />
            )}
            {loaded.state === "ready" && filtered.length === 0 && (
              <VStack padding={2}>
                <Text type="supporting" color="secondary">
                  {text.docsNoMatches}
                </Text>
              </VStack>
            )}
            {filtered.map((section) => (
              <SectionView
                key={`${section.module}:${normalized ? "found" : "all"}`}
                section={section}
                startsOpen={Boolean(normalized)}
              />
            ))}
          </VStack>
        </ScrollableArea>
      </StackItem>
    </Stack>
  );
}

/** The key changes with the search, so a section found by it opens and closes again after it. */
function SectionView({ section, startsOpen }: { section: RefSection; startsOpen: boolean }): JSX.Element {
  return (
    <Section variant="muted" padding={2} dividers={["top", "bottom"]}>
      <Collapsible
        defaultIsOpen={startsOpen}
        trigger={
          <HStack gap={2} align="center" justify="between" width="100%">
            <Code>{section.title}</Code>
            <Badge label={String(section.entries.length)} variant="neutral" />
          </HStack>
        }
      >
        <VStack gap={2} paddingBlockStart={2} paddingInline={1}>
          {section.summary ? (
            <Text type="supporting" color="secondary">
              {section.summary}
            </Text>
          ) : null}
          <Divider variant="subtle" />
          {section.entries.map((entry) => (
            <EntryView key={`${entry.kind}:${entry.name}`} entry={entry} />
          ))}
        </VStack>
      </Collapsible>
    </Section>
  );
}

function EntryView({ entry }: { entry: RefEntry }): JSX.Element {
  const params = entry.params.filter((param) => param.text);
  return (
    <Collapsible defaultIsOpen={false} trigger={<Code>{entry.name}</Code>}>
      <VStack gap={1.5} paddingInlineStart={3} paddingBlock={1.5}>
        {entry.signature && <Code>{entry.signature}</Code>}
        <Text type="supporting">{entry.summary}</Text>
        {params.map((param) => (
          <HStack key={param.name} gap={1.5} align="start" wrap="wrap">
            <Code>{param.name}</Code>
            <Text type="supporting" color="secondary">
              {param.text}
            </Text>
          </HStack>
        ))}
        {entry.members.map((member) => (
          <HStack key={member.name} gap={1.5} align="start" wrap="wrap">
            <Code>{member.signature ?? member.name}</Code>
            <Text type="supporting" color="secondary">
              {member.text}
            </Text>
          </HStack>
        ))}
      </VStack>
    </Collapsible>
  );
}
