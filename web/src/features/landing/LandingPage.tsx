// The landing page has its own entry point, with no router or session.
import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import {
  ArrowRightIcon,
  ArrowRightEndOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
  ComputerDesktopIcon,
  CubeIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import type { JSX, ReactNode } from "react";

import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { SchoolLogo } from "../../components/SchoolLogo.tsx";
import { saveLocale } from "../../core/shared/locale.ts";
import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import lampsPtBr from "../../lessons/lamps/images/answer.pt-br.webp";
import lampsRu from "../../lessons/lamps/images/answer.ru.webp";
import { useLocale } from "../../shared/i18n.tsx";
import { useThemeMode } from "../../shared/theme-mode.tsx";
import { HousePicture } from "./HousePicture.tsx";
import { TrialDialog } from "./TrialDialog.tsx";
import book from "./book.webp";
import cabin from "./cabin.webp";
import clock from "./clock.webp";
import { courseParts } from "./course.ts";
import { LANDING_TEXT } from "./landing-text.ts";
import type { LandingText } from "./landing-text.ts";
import pickaxe from "./pickaxe.webp";
import worldMobile from "./world-mobile.webp";
import world from "./world.webp";

const CONTENT_WIDTH = 1200;
const FACTS = { level: pickaxe, length: book, duration: clock, project: cabin } as const;
const NEED_ICONS = [ComputerDesktopIcon, CubeIcon, SparklesIcon];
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
      <Header text={text} locale={locale} />
      <VStack as="main">
        <Hero text={text} onSignUp={signUp} />
        <Overview text={text} />
        <LessonBand text={text} />
        <CourseBand text={text} locale={locale} />
        <PythonBand text={text} locale={locale} />
        <NeedsBand text={text} />
        <Band
          id="trial"
          title={text.closingTitle}
          lead={text.closingText}
          color="var(--color-background-green)"
        >
          <HStack hAlign="center">
            <SignUpButton text={text} onClick={signUp} />
          </HStack>
        </Band>
      </VStack>
      <VStack as="footer" hAlign="center" padding={6}>
        <VStack width="100%" maxWidth={CONTENT_WIDTH}>
          <Text type="supporting" color="secondary">
            {text.disclaimer}
          </Text>
        </VStack>
      </VStack>
      {whatsapp && (
        <TrialDialog text={text} whatsapp={whatsapp} isOpen={trialOpen} onOpenChange={setTrialOpen} />
      )}
    </VStack>
  );
}

function Header({ text, locale }: { text: LandingText; locale: Locale }): JSX.Element {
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
    <VStack
      as="header"
      hAlign="center"
      paddingInline={compact ? 3 : 5}
      paddingBlock={compact ? 3 : 5}
      gap={3}
    >
      <HStack width="100%" maxWidth={CONTENT_WIDTH} hAlign="between" vAlign="center">
        <SchoolLogo />
        {!compact && menu}
        <HStack gap={1} vAlign="center">
          {!phone && <LocaleSwitcher compact />}
          <Button
            label={text.signIn}
            variant="landingLogin"
            icon={compact ? undefined : <Icon icon={ArrowRightEndOnRectangleIcon} size="md" />}
            href={SIGN_IN_URL}
            // The app does not look at the browser's languages: pass on the one the parent reads
            onClick={() => saveLocale(locale)}
          />
          {compact && (
            <Button
              label={text.menu}
              variant="ghost"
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

function SignUpButton({ text, onClick }: { text: LandingText; onClick: () => void }): JSX.Element {
  return (
    <Button
      label={text.signUp}
      variant="trial"
      size="lg"
      onClick={onClick}
      endContent={<Icon icon={ArrowRightIcon} size="md" />}
    />
  );
}

function Hero({ text, onSignUp }: { text: LandingText; onSignUp: () => void }): JSX.Element {
  const stacked = useMediaQuery("(max-width: 48rem)");
  const dark = useThemeMode().resolvedMode === "dark";
  // In dark mode keep the bright sky clear of the white text.
  const sky = dark
    ? "linear-gradient(transparent 45%, black 69%)"
    : "linear-gradient(transparent, black 68%)";
  return (
    <VStack
      hAlign="center"
      vAlign="center"
      minHeight={stacked ? undefined : "min(40vw, 50rem)"}
      style={{
        position: "relative",
        backgroundColor:
          "color-mix(in srgb, var(--color-background-surface) 55%, var(--color-background-blue))",
        paddingBottom: stacked ? "max(75vw, 17rem)" : undefined,
      }}
    >
      <img
        src={stacked ? worldMobile : world}
        alt=""
        fetchPriority="high"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: stacked ? "center bottom" : "38% top",
          maskImage: stacked
            ? sky
            : "linear-gradient(to right, transparent, color-mix(in srgb, black 20%, transparent) 42%, black 58%)",
        }}
      />
      <VStack
        width="100%"
        hAlign="center"
        paddingInline={5}
        paddingBlockStart={10}
        paddingBlockEnd={stacked ? 2 : 10}
        style={{ position: "relative" }}
      >
        <VStack width="100%" maxWidth={CONTENT_WIDTH} hAlign={stacked ? "center" : "start"} gap={6}>
          <HStack
            gap={2}
            paddingInline={4}
            paddingBlock={2}
            vAlign="center"
            style={{ backgroundColor: "var(--color-background-surface)", borderRadius: "var(--radius-full)" }}
          >
            <HStack
              aria-hidden="true"
              style={{
                width: "var(--spacing-2)",
                height: "var(--spacing-2)",
                borderRadius: "var(--radius-full)",
                backgroundColor: "var(--color-accent)",
              }}
            />
            <Text weight="semibold" justify="center">
              {text.audience}
            </Text>
          </HStack>
          <Heading
            level={1}
            justify={stacked ? "center" : "start"}
            style={{
              fontSize: stacked ? "min(8.7vw, 3.5rem)" : "min(4.25vw, 3.85rem)",
              lineHeight: 1.08,
              fontWeight: 830,
              letterSpacing: "-0.055em",
            }}
          >
            {text.subject}
            <br />
            <Text type="inherit" style={{ fontSize: "1.25em" }}>
              {text.preposition}{" "}
              <Text
                type="inherit"
                style={{ color: dark ? "var(--color-text-accent)" : "var(--color-accent)" }}
              >
                Minecraft
              </Text>
            </Text>
          </Heading>
          <Text
            as="p"
            justify={stacked ? "center" : "start"}
            textWrap="pretty"
            style={{
              fontSize: "clamp(1rem, 1.4vw, 1.3rem)",
              lineHeight: 1.5,
              maxWidth: stacked ? "30rem" : "min(37vw, 29rem)",
            }}
          >
            {text.heroText}
          </Text>
          <SignUpButton text={text} onClick={onSignUp} />
        </VStack>
      </VStack>
    </VStack>
  );
}

function Overview({ text }: { text: LandingText }): JSX.Element {
  const narrow = useMediaQuery("(max-width: 60rem)");
  const phone = useMediaQuery("(max-width: 34rem)");
  return (
    <VStack as="section" aria-label={text.overview} paddingInline={5} paddingBlock={8} hAlign="center">
      <Grid columns={narrow ? 2 : 4} width="100%" maxWidth={CONTENT_WIDTH} rowGap={6}>
        {Object.entries(FACTS).map(([key, image], index) => {
          const fact = text.facts[key as keyof typeof FACTS];
          return (
            <HStack
              key={key}
              gap={phone ? 1 : 3}
              vAlign="center"
              hAlign="center"
              style={{
                flexDirection: phone ? "column" : "row",
                borderInlineStart: index % (narrow ? 2 : 4) ? "thin solid var(--color-border)" : undefined,
              }}
            >
              <img alt="" src={image} width={phone ? 54 : 72} height={phone ? 54 : 72} />
              <VStack gap={1} hAlign={phone ? "center" : "start"} paddingInline={phone ? 2 : 0}>
                <Text
                  style={{
                    fontSize: "clamp(1.1rem, 1.75vw, 1.6rem)",
                    fontWeight: 770,
                    letterSpacing: "-0.035em",
                  }}
                >
                  {fact.title}
                </Text>
                <Text color="secondary" justify={phone ? "center" : "start"}>
                  {fact.text}
                </Text>
              </VStack>
            </HStack>
          );
        })}
      </Grid>
    </VStack>
  );
}

function Band({
  id,
  title,
  lead,
  color,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  color?: string;
  children: ReactNode;
}): JSX.Element {
  const heading = id + "-title";
  return (
    <VStack
      as="section"
      id={id}
      tabIndex={-1}
      aria-labelledby={heading}
      hAlign="center"
      paddingInline={5}
      paddingBlock={10}
      style={{ backgroundColor: color }}
    >
      <VStack gap={10} width="100%" maxWidth={CONTENT_WIDTH} paddingBlock={5}>
        <VStack hAlign="center" gap={4}>
          <Heading
            id={heading}
            level={2}
            textWrap="balance"
            justify="center"
            style={{
              fontSize: "clamp(1.75rem,3vw,2.8rem)",
              letterSpacing: "-0.045em",
              fontWeight: 780,
              lineHeight: 1.15,
            }}
          >
            {title}
          </Heading>
          {lead && (
            <Text
              as="p"
              size="lg"
              justify="center"
              color="secondary"
              textWrap="balance"
              style={{ maxWidth: "46rem", lineHeight: 1.55 }}
            >
              {lead}
            </Text>
          )}
        </VStack>
        {children}
      </VStack>
    </VStack>
  );
}

function LessonBand({ text }: { text: LandingText }): JSX.Element {
  return (
    <Band id="lesson" title={text.lessonTitle} lead={text.lessonText} color="var(--color-background-body)">
      <Grid columns={{ minWidth: 410, max: 2 }} gap={10} align="center">
        <HousePicture text={text} />
        <VStack gap={5}>
          {text.lessonParts.map((part, index) => (
            <HStack key={part.title} gap={4}>
              <VStack style={{ flexShrink: 0 }} width="5.5rem">
                <Text weight="bold" color="accent" hasTabularNumbers>
                  {fillIn(text.minutes, {
                    from: String(LESSON_MINUTES[index - 1] ?? 0),
                    to: String(LESSON_MINUTES[index]),
                  })}
                </Text>
              </VStack>
              <VStack gap={1}>
                <Heading level={3}>{part.title}</Heading>
                <Text color="secondary">{part.text}</Text>
              </VStack>
            </HStack>
          ))}
        </VStack>
      </Grid>
    </Band>
  );
}

function CourseBand({ text, locale }: { text: LandingText; locale: Locale }): JSX.Element {
  const lessons = courseParts(locale);
  return (
    <Band id="course" title={text.courseTitle} lead={text.courseText}>
      <Grid columns={{ minWidth: 300, max: 3 }} gap={10}>
        {text.courseParts.map((part, index) => {
          const titles = lessons[index] ?? [];
          const before = lessons.slice(0, index).reduce((sum, list) => sum + list.length, 0);
          return (
            <VStack key={part.title} gap={4}>
              <HStack gap={3} vAlign="center">
                <Text type="code" color="accent" weight="bold" size="xl">
                  {String(index + 1).padStart(2, "0")}
                </Text>
                <Heading level={3} style={{ fontSize: "var(--font-size-xl)" }}>
                  {part.title}
                </Heading>
              </HStack>
              <Text color="secondary">{part.text}</Text>
              <Divider />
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
    <Band id="python" title={text.pythonTitle} lead={text.pythonText} color="var(--color-background-body)">
      <Grid columns={{ minWidth: 400, max: 2 }} gap={6} align="center">
        <img
          src={LAMPS[locale]}
          alt={text.pythonPicture}
          loading="lazy"
          style={{ display: "block", width: "100%", borderRadius: "var(--radius-container)" }}
        />
        <CodeBlock code={LAMPS_PYTHON} language="python" width="100%" hasCopyButton={false} isWrapped />
      </Grid>
    </Band>
  );
}

function NeedsBand({ text }: { text: LandingText }): JSX.Element {
  return (
    <Band id="needs" title={text.needTitle}>
      <Grid columns={{ minWidth: 280, max: 3 }} gap={8}>
        {text.needs.map((need, index) => (
          <HStack key={need.title} gap={4}>
            <Icon icon={NEED_ICONS[index] ?? CubeIcon} size="lg" color="accent" />
            <VStack gap={2}>
              <Heading level={3}>{need.title}</Heading>
              <Text color="secondary">{need.text}</Text>
            </VStack>
          </HStack>
        ))}
      </Grid>
    </Band>
  );
}
