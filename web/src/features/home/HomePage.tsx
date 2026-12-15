// Home page: studio launcher with personalized greeting, two rich mode cards (McConstructor & Python MC),
// and the three steps of how it works, over a backdrop of code.
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, Layout, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CodeBracketIcon,
  CommandLineIcon,
  CubeTransparentIcon,
  PlayIcon,
  PuzzlePieceIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { useEffect } from "react";
import type { JSX } from "react";

import { fillIn } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";
import { useSession } from "../auth/session.tsx";
import { CodeBackdrop } from "./CodeBackdrop.tsx";

const IDE_PREVIEW = `for x in range(5):
    mc.world.place(x, 64, 0, "emerald_block")
mc.player.message("Built!")`;

/** Grows with the screen: the longest word of the question must fit a phone. */
const TITLE_SIZE = "clamp(1.75rem, 8vw, 3rem)";

/** The same for both previews, so the cards match line by line. */
const PREVIEW_HEIGHT = 108;

export function HomePage(): JSX.Element {
  const text = useText();
  const { state } = useSession();
  const nick = state.status === "signedIn" ? state.session.user.mc_nick : null;

  useEffect(() => {
    document.title = text.titleHome;
  }, [text]);

  return (
    <Layout
      height="fill"
      // The backdrop stays in place while the content scrolls over it
      style={{ position: "relative", isolation: "isolate" }}
      content={
        <>
          <CodeBackdrop />
          <LayoutContent role="main" padding={6}>
            <VStack gap={8} hAlign="center" width="100%">
              {/* Hero intro */}
              <VStack gap={3} hAlign="center" maxWidth={900}>
                <Token
                  label={nick ? fillIn(text.homeWelcomeUser, { nick }) : text.homeEyebrow}
                  color="green"
                  size="md"
                  icon={<Icon icon={SparklesIcon} size="xsm" />}
                />
                <Heading
                  level={1}
                  type="display-1"
                  style={{ fontSize: TITLE_SIZE }}
                  weight="bold"
                  justify="center"
                  textWrap="balance"
                >
                  {text.homeQuestion}
                </Heading>
                <Text type="large" size="xl" color="secondary" justify="center" textWrap="balance">
                  {text.homeSubtitle}
                </Text>
              </VStack>

              {/* Primary mode cards */}
              <Grid columns={{ minWidth: 320, max: 2 }} gap={6} width="100%" maxWidth={1000}>
                <ClickableCard label="McConstructor" href="/blocks" padding={6} elevation="low">
                  <VStack gap={4} height="100%" justify="between">
                    <VStack gap={3}>
                      <HStack justify="between" align="center">
                        <Token
                          label={text.blocksBadge}
                          color="green"
                          size="sm"
                          icon={<Icon icon={PuzzlePieceIcon} size="xsm" />}
                        />
                      </HStack>
                      <VStack gap={1}>
                        <Heading level={2}>McConstructor</Heading>
                        <Text color="secondary">{text.blocksHint}</Text>
                      </VStack>
                      <Card variant="muted" padding={3} minHeight={PREVIEW_HEIGHT}>
                        <VStack gap={1} hAlign="start">
                          <Token label={text.blocksPreview1} color="yellow" />
                          <Token label={text.blocksPreview2} color="green" />
                          <Token label={text.blocksPreview3} color="blue" />
                        </VStack>
                      </Card>
                    </VStack>
                    <VStack gap={4}>
                      <VStack gap={1.5}>
                        <FeatureRow text={text.blocksFeature1} color="success" />
                        <FeatureRow text={text.blocksFeature2} color="success" />
                        <FeatureRow text={text.blocksFeature3} color="success" />
                      </VStack>
                      <CardAction label={text.blocksAction} />
                    </VStack>
                  </VStack>
                </ClickableCard>

                <ClickableCard label="Python MC" href="/ide" padding={6} elevation="low">
                  <VStack gap={4} height="100%" justify="between">
                    <VStack gap={3}>
                      <HStack justify="between" align="center">
                        <Token
                          label={text.ideBadge}
                          color="blue"
                          size="sm"
                          icon={<Icon icon={CommandLineIcon} size="xsm" />}
                        />
                      </HStack>
                      <VStack gap={1}>
                        <Heading level={2}>Python MC</Heading>
                        <Text color="secondary">{text.ideHint}</Text>
                      </VStack>
                      <CodeBlock
                        code={IDE_PREVIEW}
                        language="python"
                        width="100%"
                        hasCopyButton={false}
                        hasLanguageLabel={false}
                        style={{ minHeight: PREVIEW_HEIGHT }}
                      />
                    </VStack>
                    <VStack gap={4}>
                      <VStack gap={1.5}>
                        <FeatureRow text={text.ideFeature1} color="info" />
                        <FeatureRow text={text.ideFeature2} color="info" />
                        <FeatureRow text={text.ideFeature3} color="info" />
                      </VStack>
                      <CardAction label={text.ideAction} />
                    </VStack>
                  </VStack>
                </ClickableCard>
              </Grid>

              {/* The same three steps for blocks and Python */}
              <Card padding={6} maxWidth={1000} width="100%" elevation="low">
                <VStack gap={5}>
                  <Heading level={2}>{text.howTitle}</Heading>
                  <Grid columns={{ minWidth: 240, max: 3 }} gap={6}>
                    <HowStep
                      icon={CodeBracketIcon}
                      title={`1. ${text.howStep1Title}`}
                      description={text.howStep1Desc}
                    />
                    <HowStep
                      icon={PlayIcon}
                      title={`2. ${text.howStep2Title}`}
                      description={text.howStep2Desc}
                    />
                    <HowStep
                      icon={CubeTransparentIcon}
                      title={`3. ${text.howStep3Title}`}
                      description={text.howStep3Desc}
                    />
                  </Grid>
                </VStack>
              </Card>
            </VStack>
          </LayoutContent>
        </>
      }
    />
  );
}

/** Looks like a link but is plain text: the whole card is the link, and a button inside it would take the click. */
function CardAction({ label }: { label: string }): JSX.Element {
  return (
    <HStack gap={1.5} align="center" justify="end">
      <Text weight="semibold" color="accent">
        {label}
      </Text>
      <Icon icon={ArrowRightIcon} color="accent" size="sm" />
    </HStack>
  );
}

function FeatureRow({ text, color }: { text: string; color: "success" | "info" }): JSX.Element {
  return (
    <HStack gap={2} align="center">
      <Icon icon={CheckCircleIcon} color={color} size="sm" />
      <Text type="supporting" color="secondary">
        {text}
      </Text>
    </HStack>
  );
}

function HowStep({
  icon,
  title,
  description,
}: {
  icon: typeof CubeTransparentIcon;
  title: string;
  description: string;
}): JSX.Element {
  return (
    <VStack gap={2}>
      <HStack gap={2} align="center">
        <Icon icon={icon} color="accent" size="md" />
        <Heading level={3}>{title}</Heading>
      </HStack>
      <Text type="supporting" color="secondary">
        {description}
      </Text>
    </VStack>
  );
}
