// The landing page has its own entry point, with no router or session.
import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import type { JSX, ReactNode } from "react";

import { DisplayHeading } from "../../components/DisplayHeading.tsx";
import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { SchoolLogo } from "../../components/SchoolLogo.tsx";
import { Sea } from "../../components/Sea.tsx";
import { IslandPicture } from "../../components/island/IslandPicture.tsx";
import { LIGHTHOUSE_ISLAND } from "../../components/island/lighthouse.ts";
import { COURSE_ISLANDS, LAMPS_ISLAND } from "./islands.ts";
import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import lampsPtBr from "../../lessons/lamps/images/answer.pt-br.webp";
import lampsRu from "../../lessons/lamps/images/answer.ru.webp";
import { useLocale } from "../../shared/i18n.tsx";
import { HousePicture } from "./HousePicture.tsx";
import { TrialDialog } from "./TrialDialog.tsx";
import { courseParts } from "./course.ts";
import { LANDING_TEXT } from "./landing-text.ts";
import type { LandingText } from "./landing-text.ts";

const CONTENT_WIDTH = 1200;
/** Below it the columns of a section go one under the other. */
const NARROW = "(max-width: 54rem)";
/** The height of a minute in the ruler of the lesson. */
const MINUTE_REM = 0.95;
/** One colour for a part of the lesson, from the blocks of the islands. */
const LESSON_COLORS = ["yellow", "green", "blue", "purple", "red", "yellow"].map(
  (name) => `var(--school-voxel-${name})`,
);
const FACTS = ["level", "length", "duration", "project"] as const;
/** When each part of the lesson ends. */
const LESSON_MINUTES = [5, 10, 20, 35, 40, 45];
const LAMPS: Record<Locale, string> = { ru: lampsRu, "pt-br": lampsPtBr };

/** The program of the picture next to it (lesson 11), in Python. */
const LAMPS_PYTHON = `x = 0
for i in range(4):
    mc.world.place(x, 0, -4, "oak_log")
    mc.world.place(x, 1, -4, "glowstone")
    x += 2`;

/** The app's sign-in page; it sends a family that is already signed in to their account. */
const SIGN_IN_URL = `${import.meta.env.BASE_URL}login`;

export function LandingPage({ whatsapp }: { whatsapp: string }): JSX.Element {
  const { locale } = useLocale();
  const text = LANDING_TEXT[locale];
  const [trialOpen, setTrialOpen] = useState(false);
  const signUp = (): void => setTrialOpen(true);

  useEffect(() => {
    document.title = text.documentTitle;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = text.description;
  }, [text]);

  return (
    <VStack style={{ backgroundColor: "var(--color-background-surface)" }}>
      <Sea hAlign="center">
        <Header text={text} />
      </Sea>
      <VStack as="main">
        <Hero text={text} onSignUp={signUp} />
        <Overview text={text} />
        <LessonBand text={text} />
        <CourseBand text={text} locale={locale} />
        <PythonBand text={text} locale={locale} />
        <NeedsBand text={text} />
        <Closing text={text} onSignUp={signUp} />
      </VStack>
      <Sea as="footer" hAlign="center" paddingInline={5} paddingBlock={6}>
        <VStack width="100%" maxWidth={CONTENT_WIDTH}>
          <Text type="supporting" color="inherit">
            {text.disclaimer}
          </Text>
        </VStack>
      </Sea>
      <TrialDialog text={text} whatsapp={whatsapp} isOpen={trialOpen} onOpenChange={setTrialOpen} />
    </VStack>
  );
}

function Header({ text }: { text: LandingText }): JSX.Element {
  const compact = useMediaQuery("(max-width: 76rem)");
  const phone = useMediaQuery("(max-width: 32rem)");
  const [expanded, setExpanded] = useState(false);

  function jump(id: string): void {
    setExpanded(false);
    const section = document.getElementById(id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView?.();
  }

  const menu = (
    <HStack as="nav" style={{ flexDirection: compact ? "column" : "row" }} gap={1}>
      {phone && <LocaleSwitcher compact />}
      {Object.entries(text.nav).map(([id, label]) => (
        <Button key={id} variant="landingNav" label={label} onClick={() => jump(id)} />
      ))}
    </HStack>
  );
  return (
    <VStack as="header" width="100%" hAlign="center" paddingInline={5} paddingBlock={4} gap={3}>
      <HStack width="100%" maxWidth={CONTENT_WIDTH} hAlign="between" vAlign="center">
        <SchoolLogo compact={phone} onDark />
        {!compact && menu}
        <HStack gap={1} vAlign="center">
          {!phone && <LocaleSwitcher compact />}
          <Button label={text.signIn} variant="landingLogin" href={SIGN_IN_URL} />
          {compact && (
            <Button
              label={text.menu}
              variant="landingNav"
              isIconOnly
              size="lg"
              aria-expanded={expanded}
              icon={<Icon icon={expanded ? XMarkIcon : Bars3Icon} size="md" />}
              onClick={() => setExpanded(!expanded)}
            />
          )}
        </HStack>
      </HStack>
      {compact && expanded && menu}
    </VStack>
  );
}

/** Two columns of a section; one under the other on a phone. */
function Columns({
  sides,
  gap = 10,
  children,
}: {
  sides: string;
  gap?: 6 | 10;
  children: ReactNode;
}): JSX.Element {
  const narrow = useMediaQuery(NARROW);
  return (
    <Grid
      gap={gap}
      width="100%"
      style={{ gridTemplateColumns: narrow ? "minmax(0, 1fr)" : sides, alignItems: "start" }}
    >
      {children}
    </Grid>
  );
}

function Hero({ text, onSignUp }: { text: LandingText; onSignUp: () => void }): JSX.Element {
  const narrow = useMediaQuery(NARROW);
  return (
    <Sea hAlign="center" paddingInline={5} paddingBlockStart={6} paddingBlockEnd={10}>
      <VStack width="100%" maxWidth={CONTENT_WIDTH}>
        <Columns sides="minmax(0, 6fr) minmax(0, 7fr)">
          <VStack gap={5} align="start" style={{ alignSelf: "center" }}>
            <DisplayHeading
              level={1}
              color="inherit"
              size={narrow ? "min(6.8vw, 2.4rem)" : "min(3.1vw, 2.5rem)"}
            >
              {text.subject} {text.preposition} Minecraft
            </DisplayHeading>
            <VStack gap={2} style={{ maxWidth: "30rem" }}>
              <Text as="p" size="lg" weight="semibold" color="inherit">
                {text.audience}
              </Text>
              <Text as="p" size="lg" color="inherit" textWrap="pretty" style={{ lineHeight: 1.5 }}>
                {text.heroText}
              </Text>
            </VStack>
            <Button label={text.signUp} variant="trial" size="lg" onClick={onSignUp} />
          </VStack>
          <HousePicture text={text} />
        </Columns>
      </VStack>
    </Sea>
  );
}

function Overview({ text }: { text: LandingText }): JSX.Element {
  const narrow = useMediaQuery(NARROW);
  return (
    <VStack
      as="section"
      aria-label={text.overview}
      paddingInline={5}
      paddingBlock={8}
      hAlign="center"
      style={{ backgroundColor: "var(--color-accent-muted)" }}
    >
      <Grid columns={narrow ? 2 : 4} width="100%" maxWidth={CONTENT_WIDTH} gap={6}>
        {FACTS.map((key) => (
          <VStack key={key} gap={1}>
            <Text size="xl" weight="bold">
              {text.facts[key].title}
            </Text>
            <Text color="secondary">{text.facts[key].text}</Text>
          </VStack>
        ))}
      </Grid>
    </VStack>
  );
}

function Band({
  id,
  title,
  lead,
  color,
  isSplit = false,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  color?: string;
  /** The heading stands beside the content, not over it. */
  isSplit?: boolean;
  children: ReactNode;
}): JSX.Element {
  const heading = id + "-title";
  const intro = (
    <VStack gap={4} style={{ maxWidth: "44rem" }}>
      <DisplayHeading id={heading} level={2} size="clamp(1.4rem, 2.5vw, 2.1rem)">
        {title}
      </DisplayHeading>
      {lead && (
        <Text as="p" size="lg" color="secondary" textWrap="pretty" style={{ lineHeight: 1.55 }}>
          {lead}
        </Text>
      )}
    </VStack>
  );
  return (
    <VStack
      as="section"
      id={id}
      tabIndex={-1}
      aria-labelledby={heading}
      hAlign="center"
      paddingInline={5}
      style={{ backgroundColor: color, paddingBlock: "clamp(3rem, 7vw, 6rem)" }}
    >
      <VStack gap={10} width="100%" maxWidth={CONTENT_WIDTH}>
        {isSplit ? (
          <Columns sides="minmax(0, 5fr) minmax(0, 7fr)">
            {intro}
            {children}
          </Columns>
        ) : (
          <>
            {intro}
            {children}
          </>
        )}
      </VStack>
    </VStack>
  );
}

/** The lesson as a ruler of time: the height of each part is its minutes. */
function LessonBand({ text }: { text: LandingText }): JSX.Element {
  return (
    <Band id="lesson" title={text.lessonTitle} lead={text.lessonText} isSplit>
      <VStack gap={1}>
        {text.lessonParts.map((part, index) => {
          const from = LESSON_MINUTES[index - 1] ?? 0;
          const to = LESSON_MINUTES[index] ?? from;
          return (
            <HStack key={part.title} gap={4} style={{ minHeight: `${(to - from) * MINUTE_REM}rem` }}>
              <VStack
                aria-hidden="true"
                style={{
                  width: "var(--spacing-3)",
                  flexShrink: 0,
                  borderRadius: "var(--radius-element)",
                  backgroundColor: LESSON_COLORS[index],
                }}
              />
              <VStack gap={1} paddingBlock={1}>
                <HStack gap={3} vAlign="center" wrap="wrap">
                  <Heading level={3}>{part.title}</Heading>
                  <Text color="secondary" hasTabularNumbers>
                    {fillIn(text.minutes, { from: String(from), to: String(to) })}
                  </Text>
                </HStack>
                <Text color="secondary">{part.text}</Text>
              </VStack>
            </HStack>
          );
        })}
      </VStack>
    </Band>
  );
}

/** A piece of the sea with an island; the picture never stretches it. */
function PictureFrame({ ratio, children }: { ratio: string; children: ReactNode }): JSX.Element {
  return (
    <Sea style={{ position: "relative", borderRadius: "var(--radius-container)", aspectRatio: ratio }}>
      <VStack style={{ position: "absolute", inset: "var(--spacing-3)" }}>{children}</VStack>
    </Sea>
  );
}

function CourseBand({ text, locale }: { text: LandingText; locale: Locale }): JSX.Element {
  const lessons = courseParts(locale);
  return (
    <Band id="course" title={text.courseTitle} lead={text.courseText} color="var(--color-background-body)">
      <Grid columns={{ minWidth: 280, max: 3 }} columnGap={8} rowGap={10}>
        {text.courseParts.map((part, index) => {
          const titles = lessons[index] ?? [];
          const before = lessons.slice(0, index).reduce((sum, list) => sum + list.length, 0);
          const island = COURSE_ISLANDS[index];
          return (
            <VStack key={part.title} gap={4}>
              <PictureFrame ratio="16 / 10">
                {island && <IslandPicture scene={island} height={5} />}
              </PictureFrame>
              <VStack gap={1}>
                <Heading level={3} style={{ fontSize: "var(--font-size-xl)" }}>
                  {part.title}
                </Heading>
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

/** The same program twice, and the lamps both of them put. */
function PythonBand({ text, locale }: { text: LandingText; locale: Locale }): JSX.Element {
  return (
    <Band id="python" title={text.pythonTitle} lead={text.pythonText}>
      <Columns sides="minmax(0, 1fr) minmax(0, 1fr)" gap={6}>
        <img
          src={LAMPS[locale]}
          alt={text.pythonPicture}
          loading="lazy"
          style={{ display: "block", width: "100%", borderRadius: "var(--radius-container)" }}
        />
        <VStack gap={6}>
          <CodeBlock code={LAMPS_PYTHON} language="python" width="100%" hasCopyButton={false} isWrapped />
          <PictureFrame ratio="16 / 9">
            <IslandPicture scene={LAMPS_ISLAND} height={2} />
          </PictureFrame>
        </VStack>
      </Columns>
    </Band>
  );
}

function NeedsBand({ text }: { text: LandingText }): JSX.Element {
  return (
    <Band id="needs" title={text.needTitle} color="var(--color-background-body)" isSplit>
      <VStack gap={6}>
        {text.needs.map((need) => (
          <VStack key={need.title} gap={1}>
            <Heading level={3}>{need.title}</Heading>
            <Text color="secondary">{need.text}</Text>
          </VStack>
        ))}
      </VStack>
    </Band>
  );
}

function Closing({ text, onSignUp }: { text: LandingText; onSignUp: () => void }): JSX.Element {
  return (
    <Sea as="section" id="trial" hAlign="center" paddingInline={5} paddingBlock={10}>
      <VStack width="100%" maxWidth={CONTENT_WIDTH} gap={10}>
        <Columns sides="minmax(0, 6fr) minmax(0, 5fr)">
          <VStack gap={5} align="start" style={{ alignSelf: "center" }}>
            <DisplayHeading level={2} color="inherit" size="clamp(1.4rem, 2.8vw, 2.4rem)">
              {text.closingTitle}
            </DisplayHeading>
            <Text as="p" size="lg" color="inherit">
              {text.closingText}
            </Text>
            <Button label={text.signUp} variant="trial" size="lg" onClick={onSignUp} />
          </VStack>
          <IslandPicture scene={LIGHTHOUSE_ISLAND} height={14} />
        </Columns>
      </VStack>
    </Sea>
  );
}
