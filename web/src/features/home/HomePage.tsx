// Two entry points into the studio, an island for each. Project management lives in each editor.
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Grid } from "@astryxdesign/core/Grid";
import { LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useEffect, useState } from "react";
import type { JSX } from "react";

import { DisplayHeading } from "../../components/DisplayHeading.tsx";
import { Sea } from "../../components/Sea.tsx";
import { IslandPicture } from "../../components/island/IslandPicture.tsx";
import { BLOCKS_ISLAND, PYTHON_ISLAND } from "./islands.ts";
import type { IslandScene } from "../../components/island/voxels.ts";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { FRAME } from "../app/AppLayout.tsx";

export function HomePage(): JSX.Element {
  const text = useText();
  const narrow = useMediaQuery("(max-width: 48rem)");
  useEffect(() => {
    document.title = text.titleHome;
  }, [text]);

  return (
    <LayoutContent role="main" padding={0}>
      <VStack minHeight="100%" gap={6} style={{ padding: FRAME }}>
        <Sea
          align="center"
          gap={narrow ? 6 : 4}
          paddingInline={narrow ? 4 : 8}
          paddingBlock={narrow ? 6 : 8}
          style={{ flex: 1, borderRadius: "var(--radius-container)" }}
        >
          <VStack gap={2} align="center">
            <DisplayHeading level={1} justify="center" color="inherit" size="clamp(1.4rem, 3.2vw, 2.5rem)">
              {text.homeQuestion}
            </DisplayHeading>
            <Text as="p" size="lg" justify="center" color="inherit" textWrap="balance">
              {text.homeSubtitle}
            </Text>
          </VStack>
          <Grid columns={narrow ? 1 : 2} gap={narrow ? 6 : 8} width="100%" maxWidth="70rem">
            <EditorIsland
              title="McConstructor"
              href="/blocks"
              scene={BLOCKS_ISLAND}
              testId="island-blocks"
              description={text.blocksHint}
              mode={text.constructorMode}
            />
            <EditorIsland
              title="Python MC"
              href="/ide"
              scene={PYTHON_ISLAND}
              testId="island-python"
              description={text.ideHint}
              mode={text.pythonMode}
            />
          </Grid>
        </Sea>
        <VStack align="center" paddingInline={4} paddingBlock={2}>
          <Grid columns={{ minWidth: 240, max: 3 }} gap={6} width="100%" maxWidth="70rem">
            <HowStep title={`1. ${text.howStep1Title}`} description={text.howStep1Desc} />
            <HowStep title={`2. ${text.howStep2Title}`} description={text.howStep2Desc} />
            <HowStep title={`3. ${text.howStep3Title}`} description={text.howStep3Desc} />
          </Grid>
        </VStack>
      </VStack>
    </LayoutContent>
  );
}

function EditorIsland({
  title,
  href,
  scene,
  testId,
  description,
  mode,
}: {
  title: string;
  href: string;
  scene: IslandScene;
  testId: string;
  description: string;
  mode: string;
}): JSX.Element {
  const text = useText();
  const [isPointed, setPointed] = useState(false);
  return (
    <AppLink
      href={href}
      aria-label={title}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      style={{
        color: "inherit",
        textDecoration: "none",
        borderRadius: "var(--radius-container)",
        backgroundColor: isPointed ? "var(--school-sea-hover)" : undefined,
        transition: "background-color var(--duration-fast) var(--ease-standard)",
      }}
    >
      <VStack align="center" gap={4} padding={4} height="100%">
        <VStack width="100%" style={{ height: "clamp(11rem, min(40vh, 58vw), 24rem)" }}>
          <IslandPicture scene={scene} height={7} testId={testId} />
        </VStack>
        <VStack align="center" gap={1} style={{ flex: 1 }}>
          <Heading level={2} color="inherit" style={{ fontSize: "clamp(1.4rem, 2.2vw, 1.8rem)" }}>
            {title}
          </Heading>
          <Text as="p" justify="center" color="inherit" textWrap="balance">
            {description}
          </Text>
        </VStack>
        <VStack
          paddingInline={6}
          paddingBlock={3}
          style={{
            color: "var(--school-sea)",
            backgroundColor: "var(--school-on-sea)",
            borderRadius: "var(--radius-element)",
          }}
        >
          <Text color="inherit" size="lg" weight="bold">
            <Text type="inherit">{text.openMode}</Text> {mode}
          </Text>
        </VStack>
      </VStack>
    </AppLink>
  );
}

function HowStep({ title, description }: { title: string; description: string }): JSX.Element {
  return (
    <VStack gap={1}>
      <Heading level={3}>{title}</Heading>
      <Text color="secondary">{description}</Text>
    </VStack>
  );
}
