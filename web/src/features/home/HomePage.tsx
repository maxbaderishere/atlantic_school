// Two entry points into the studio. Project management lives in each editor.
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ArrowRightIcon, CodeBracketIcon, CubeTransparentIcon, PlayIcon } from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import type { JSX } from "react";

import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useThemeMode } from "../../shared/theme-mode.tsx";
import { CodeBackdrop } from "./CodeBackdrop.tsx";
import blocks from "./blocks.webp";
import python from "./python.webp";
import sky from "./sky.webp";

export function HomePage(): JSX.Element {
  const text = useText();
  const { resolvedMode } = useThemeMode();
  useEffect(() => {
    document.title = text.titleHome;
  }, [text]);

  return (
    <LayoutContent role="main" padding={0}>
      <VStack
        minHeight="100%"
        paddingInline={5}
        paddingBlock={10}
        gap={8}
        align="center"
        style={{
          backgroundImage:
            resolvedMode === "light"
              ? `url(${sky})`
              : `linear-gradient(color-mix(in srgb, var(--color-background-body) 90%, transparent),var(--color-background-body)),url(${sky})`,
          backgroundSize: "100% 100%",
          backgroundColor: "var(--color-background-body)",
        }}
      >
        <VStack gap={3} align="center">
          <Heading
            level={1}
            justify="center"
            textWrap="balance"
            style={{
              fontSize: "clamp(1.55rem, 4.2vw, 3.75rem)",
              fontWeight: 820,
              lineHeight: 1.1,
              letterSpacing: "-0.05em",
            }}
          >
            {text.homeQuestion}
          </Heading>
          <Text
            justify="center"
            color="secondary"
            textWrap="balance"
            style={{ fontSize: "clamp(1rem, 1.8vw, 1.45rem)" }}
          >
            {text.homeSubtitle}
          </Text>
        </VStack>
        <Grid columns={{ minWidth: 300, max: 2 }} gap={6} width="100%" maxWidth="min(90vw, 144vh, 82rem)">
          <ModeCard
            title="McConstructor"
            href="/blocks"
            illustration={blocks}
            description={text.blocksHint}
            mode={text.constructorMode}
          />
          <ModeCard
            title="Python MC"
            href="/ide"
            illustration={python}
            description={text.ideHint}
            mode={text.pythonMode}
          />
        </Grid>
      </VStack>
      <VStack
        padding={8}
        align="center"
        style={{
          position: "relative",
          isolation: "isolate",
          backgroundColor: "var(--color-background-surface)",
        }}
      >
        <CodeBackdrop />
        <Grid columns={{ minWidth: 240, max: 3 }} gap={6} width="100%" maxWidth={1152}>
          <HowStep
            icon={CodeBracketIcon}
            title={`1. ${text.howStep1Title}`}
            description={text.howStep1Desc}
          />
          <HowStep icon={PlayIcon} title={`2. ${text.howStep2Title}`} description={text.howStep2Desc} />
          <HowStep
            icon={CubeTransparentIcon}
            title={`3. ${text.howStep3Title}`}
            description={text.howStep3Desc}
          />
        </Grid>
      </VStack>
    </LayoutContent>
  );
}

function ModeCard({
  title,
  href,
  illustration,
  description,
  mode,
}: {
  title: string;
  href: string;
  illustration: string;
  description: string;
  mode: string;
}): JSX.Element {
  const text = useText();
  const [highlighted, setHighlighted] = useState(false);
  return (
    <AppLink
      href={href}
      aria-label={title}
      onPointerEnter={() => setHighlighted(true)}
      onPointerLeave={() => setHighlighted(false)}
      style={{
        textDecoration: "none",
        borderRadius: "var(--radius-chat)",
        transition: "box-shadow var(--duration-fast) var(--ease-standard)",
        boxShadow: highlighted ? "var(--shadow-high)" : "var(--shadow-med)",
      }}
    >
      <VStack
        height="100%"
        style={{
          overflow: "hidden",
          borderRadius: "var(--radius-chat)",
          backgroundColor: "var(--color-background-card)",
        }}
      >
        <img
          src={illustration}
          alt=""
          style={{
            width: "100%",
            aspectRatio: "16/9",
            objectFit: "cover",
            borderRadius: "var(--radius-container)",
          }}
        />
        <VStack padding={5} gap={5} justify="between" style={{ flex: 1 }}>
          <VStack gap={1}>
            <Heading
              level={2}
              style={{
                fontSize: "clamp(1.6rem, 3vw, 2.65rem)",
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: "-0.045em",
              }}
            >
              {title}
            </Heading>
            <Text style={{ fontSize: "clamp(1rem,1.3vw,1.2rem)", lineHeight: 1.4 }}>{description}</Text>
          </VStack>
          <HStack
            gap={3}
            align="center"
            justify="center"
            padding={4}
            style={{
              backgroundColor: href === "/blocks" ? "var(--color-accent)" : "var(--color-syntax-keyword)",
              color: "var(--color-on-accent)",
              borderRadius: "var(--radius-container)",
            }}
          >
            <Text color="inherit" weight="bold" style={{ fontSize: "clamp(1rem, 1.65vw, 1.375rem)" }}>
              <Text type="inherit">{text.openMode}</Text> {mode}
            </Text>
            <Icon icon={ArrowRightIcon} size="md" />
          </HStack>
        </VStack>
      </VStack>
    </AppLink>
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
