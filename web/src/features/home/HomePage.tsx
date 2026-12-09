// Home page: the choice of mode. McConstructor is a page of this app; Python IDE is still the old page.
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, Layout, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useEffect } from "react";
import type { JSX } from "react";

import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { serverPage } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";

const IDE_PREVIEW = 'for x in range(5):\n    mc.world.place(x, 64, 0, "stone")';

export function HomePage(): JSX.Element {
  const text = useText();

  useEffect(() => {
    document.title = text.titleHome;
  }, [text]);

  return (
    <Layout
      content={
        <LayoutContent role="main" padding={6}>
          <VStack gap={10}>
            <HStack gap={3} hAlign="between" vAlign="center">
              <Heading level={1} type="display-2">
                Atlantic School
              </Heading>
              <LocaleSwitcher />
            </HStack>
            <VStack gap={6} hAlign="center">
              <Heading level={2} justify="center" textWrap="balance">
                {text.homeQuestion}
              </Heading>
              <Grid columns={{ minWidth: 280, max: 2 }} gap={6} maxWidth={800}>
                {/* The new McConstructor of this app (a path of the router, LinkProvider). */}
                <ClickableCard label="McConstructor" href="/blocks">
                  <VStack gap={3}>
                    <Heading level={3}>McConstructor</Heading>
                    <Text color="secondary">{text.blocksHint}</Text>
                  </VStack>
                </ClickableCard>
                {/* The old page until phase 5 moves it here; then href="/ide" like McConstructor. */}
                <ClickableCard label="Python IDE" href={serverPage("/ide")}>
                  <VStack gap={3}>
                    <Heading level={3}>Python IDE</Heading>
                    <Text color="secondary">{text.ideHint}</Text>
                    <CodeBlock
                      code={IDE_PREVIEW}
                      language="python"
                      hasCopyButton={false}
                      hasLanguageLabel={false}
                    />
                  </VStack>
                </ClickableCard>
              </Grid>
            </VStack>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
