// The landing page of the school, for parents: what a child does here, how a lesson goes, the course
// and what they need at home. It stands apart from the app (its own entry, src/landing.tsx): no
// router, no session, so it can move to a site of its own.
import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, StackItem, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import { CubeIcon } from "@heroicons/react/24/outline";
import { useEffect, useId } from "react";
import type { JSX, ReactNode } from "react";

import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import lampsPtBr from "../../lessons/lamps/images/answer.pt-br.webp";
import lampsRu from "../../lessons/lamps/images/answer.ru.webp";
import { useLocale } from "../../shared/i18n.tsx";
import { HousePicture } from "./HousePicture.tsx";
import { courseParts } from "./course.ts";
import { LANDING_TEXT } from "./landing-text.ts";
import type { LandingText } from "./landing-text.ts";

/** Grows with the screen, as the title of the app's home page. */
const TITLE_SIZE = "clamp(2rem, 5vw, 3.25rem)";
const CONTENT_WIDTH = 1160;
/** A comfortable line of text. */
const TEXT_WIDTH = 620;

/** Where each part of a lesson ends, in minutes (docs/constructor-course.md). */
const LESSON_MINUTES = [5, 10, 20, 35, 40, 45];
const LESSON_LENGTH = 45;
/** The part where the child works alone. */
const OWN_WORK = 3;

const LAMPS: Record<Locale, string> = { ru: lampsRu, "pt-br": lampsPtBr };

/** The program of the picture next to it (lesson 11), in Python. */
const LAMPS_PYTHON = `x = 0
for i in range(4):
    mc.world.place(x, 0, -4, "oak_log")
    mc.world.place(x, 1, -4, "glowstone")
    x += 2`;

/** Placeholder: will open the sign-up for a trial lesson (WhatsApp). */
function signUp(): void {}

/** Placeholder: will open the app's sign-in page, /next/login. */
function signIn(): void {}

export function LandingPage(): JSX.Element {
  const { locale } = useLocale();
  const text = LANDING_TEXT[locale];

  useEffect(() => {
    document.title = text.documentTitle;
  }, [text]);

  return (
    <VStack style={{ minHeight: "100vh", backgroundColor: "var(--color-background-body)" }}>
      <TopNav
        heading={
          <TopNavHeading logo={<Icon icon={CubeIcon} color="accent" size="md" />} heading="Atlantic School" />
        }
        endContent={<Button label={text.signIn} variant="ghost" onClick={signIn} />}
      />
      <VStack as="main">
        <Hero text={text} />
        <LessonBand text={text} />
        <CourseBand text={text} locale={locale} />
        <PythonBand text={text} locale={locale} />
        <NeedsBand text={text} />
        <Band title={text.closingTitle} lead={text.closingText} color="var(--color-background-green)">
          <SignUpButton text={text} />
        </Band>
      </VStack>
      <VStack
        as="footer"
        hAlign="center"
        padding={6}
        style={{ backgroundColor: "var(--color-background-muted)" }}
      >
        <VStack width="100%" maxWidth={CONTENT_WIDTH}>
          <Text type="supporting" color="secondary">
            {text.disclaimer}
          </Text>
        </VStack>
      </VStack>
    </VStack>
  );
}

function SignUpButton({ text }: { text: LandingText }): JSX.Element {
  return (
    <HStack>
      <Button label={text.signUp} variant="primary" size="lg" onClick={signUp} />
    </HStack>
  );
}

function Hero({ text }: { text: LandingText }): JSX.Element {
  return (
    <VStack
      hAlign="center"
      paddingInline={6}
      paddingBlock={10}
      style={{ backgroundColor: "var(--color-background-blue)" }}
    >
      <Grid columns={{ minWidth: 300, max: 2 }} gap={10} align="center" width="100%" maxWidth={CONTENT_WIDTH}>
        <VStack gap={6}>
          <Heading
            level={1}
            type="display-1"
            weight="bold"
            style={{ fontSize: TITLE_SIZE }}
            textWrap="balance"
          >
            {text.heroTitle}
          </Heading>
          <Text as="p" size="lg">
            {text.heroText}
          </Text>
          <SignUpButton text={text} />
        </VStack>
        <HousePicture text={text} />
      </Grid>
    </VStack>
  );
}

/** A part of the page over its whole width, named by its heading. */
function Band({
  title,
  lead,
  color,
  children,
}: {
  title: string;
  lead?: string;
  /** A token of the theme; the page's own background by default. */
  color?: string;
  children: ReactNode;
}): JSX.Element {
  const id = useId();
  return (
    <VStack
      as="section"
      aria-labelledby={id}
      hAlign="center"
      paddingInline={6}
      paddingBlock={10}
      style={{ backgroundColor: color }}
    >
      <VStack gap={8} width="100%" maxWidth={CONTENT_WIDTH}>
        <VStack gap={3} maxWidth={TEXT_WIDTH}>
          <Heading id={id} level={2} type="display-3" textWrap="balance">
            {title}
          </Heading>
          {lead ? (
            <Text as="p" size="lg" color="secondary">
              {lead}
            </Text>
          ) : null}
        </VStack>
        {children}
      </VStack>
    </VStack>
  );
}

/** The parts of a lesson, each with its place in the 45 minutes. */
function LessonBand({ text }: { text: LandingText }): JSX.Element {
  return (
    <Band title={text.lessonTitle} lead={text.lessonText}>
      <VStack gap={5}>
        {text.lessonParts.map((part, index) => {
          const from = LESSON_MINUTES[index - 1] ?? 0;
          const to = LESSON_MINUTES[index] ?? LESSON_LENGTH;
          return (
            <Grid
              key={part.title}
              columns={{ minWidth: 300, max: 2 }}
              columnGap={10}
              rowGap={3}
              align="center"
            >
              <VStack gap={1}>
                <Heading level={3}>{part.title}</Heading>
                <Text color="secondary">{part.text}</Text>
              </VStack>
              <VStack gap={1}>
                <Text
                  type="supporting"
                  hasTabularNumbers
                  // The last label is wider than its bar: it ends where the lesson does
                  style={
                    to === LESSON_LENGTH ? { alignSelf: "flex-end" } : { marginInlineStart: share(from) }
                  }
                  textWrap="nowrap"
                >
                  {fillIn(text.minutes, { from: String(from), to: String(to) })}
                </Text>
                <HStack
                  aria-hidden="true"
                  style={{
                    height: "var(--spacing-3)",
                    marginInlineStart: share(from),
                    width: share(to - from),
                    borderRadius: "var(--radius-inner)",
                    backgroundColor: index === OWN_WORK ? "var(--color-success)" : "var(--color-border-blue)",
                  }}
                />
              </VStack>
            </Grid>
          );
        })}
      </VStack>
    </Band>
  );
}

function share(minutes: number): string {
  return `${(minutes / LESSON_LENGTH) * 100}%`;
}

function CourseBand({ text, locale }: { text: LandingText; locale: Locale }): JSX.Element {
  const lessons = courseParts(locale);
  return (
    <Band title={text.courseTitle} lead={text.courseText} color="var(--color-background-surface)">
      <Grid columns={{ minWidth: 280, max: 3 }} columnGap={8} rowGap={8}>
        {text.courseParts.map((part, index) => {
          const titles = lessons[index] ?? [];
          const before = lessons.slice(0, index).reduce((sum, list) => sum + list.length, 0);
          return (
            <VStack key={part.title} gap={4}>
              <Divider />
              <VStack gap={1}>
                <Heading level={3}>{part.title}</Heading>
                <Text color="secondary">{part.text}</Text>
              </VStack>
              <List listStyle="decimal" start={before + 1} density="compact" edge="flush">
                {titles.map((title) => (
                  <ListItem key={title} label={title} />
                ))}
              </List>
            </VStack>
          );
        })}
      </Grid>
    </Band>
  );
}

function PythonBand({ text, locale }: { text: LandingText; locale: Locale }): JSX.Element {
  return (
    <Band title={text.pythonTitle} lead={text.pythonText}>
      <Grid columns={{ minWidth: 300, max: 2 }} gap={6} align="center">
        <img
          src={LAMPS[locale]}
          alt={text.pythonPicture}
          loading="lazy"
          style={{ display: "block", maxWidth: "100%", borderRadius: "var(--radius-container)" }}
        />
        <CodeBlock
          code={LAMPS_PYTHON}
          language="python"
          width="100%"
          hasCopyButton={false}
          hasLanguageLabel={false}
        />
      </Grid>
    </Band>
  );
}

function NeedsBand({ text }: { text: LandingText }): JSX.Element {
  return (
    <Band title={text.needTitle} color="var(--color-background-surface)">
      <Grid columns={{ minWidth: 280, max: 3 }} gap={8}>
        {text.needs.map((need) => (
          <StackItem key={need.title}>
            <VStack gap={1}>
              <Heading level={3}>{need.title}</Heading>
              <Text color="secondary">{need.text}</Text>
            </VStack>
          </StackItem>
        ))}
      </Grid>
    </Band>
  );
}
