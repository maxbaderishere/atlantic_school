// The lesson to go on with: its place in the course, the step and the button.
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Heading, Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ArrowRight } from "lucide-react";
import type { CSSProperties, JSX } from "react";

import { useLocale } from "../../shared/i18n.tsx";
import type { CourseData } from "../account/course-progress.ts";
import type { Loadable } from "../account/views/contract.ts";
import { RemoteBlock } from "../account/views/RemoteBlock.tsx";
import { lessonCard } from "./home-data.ts";
import type { LessonCard } from "./home-data.ts";
import { Note, Sheet } from "../../components/Sheet.tsx";

export function LessonSheet({ courses }: { courses: Loadable<CourseData> }): JSX.Element {
  const { locale, text } = useLocale();
  return (
    <Sheet>
      <RemoteBlock data={courses}>
        {(data) => {
          const card = lessonCard(data, locale, text);
          return card ? <Current card={card} /> : <Text>{text.coursesDone}</Text>;
        }}
      </RemoteBlock>
    </Sheet>
  );
}

function Current({ card }: { card: LessonCard }): JSX.Element {
  const { text } = useLocale();
  const narrow = useMediaQuery("(max-width: 48rem)");
  // A row this wide has room for the words and the button only; a phone puts the steps between them
  const crowded = useMediaQuery("(max-width: 64rem)") && !narrow;
  return (
    <HStack
      gap={narrow ? 4 : 10}
      align={narrow ? "stretch" : "center"}
      style={{ flexDirection: narrow ? "column" : "row" }}
    >
      <VStack gap={1} style={{ flex: 1, minWidth: 0 }}>
        <Note>
          {card.course} • {card.position}
        </Note>
        <Heading level={2} style={{ fontSize: "1.8rem", fontWeight: 680, letterSpacing: "-0.04em" }}>
          {card.title}
        </Heading>
        <Note>
          {card.step} • {card.stepTitle}
        </Note>
      </VStack>
      {/* The words above say the same */}
      <HStack
        gap={1}
        aria-hidden="true"
        style={{ flex: narrow ? undefined : "0 1 15.3rem", display: crowded ? "none" : undefined }}
      >
        {card.steps.map((step) => (
          <HStack key={step.id} style={{ ...STEP, ...STEP_STATE[step.state] }} />
        ))}
      </HStack>
      <Button
        label={card.isStarted ? text.continueLesson : text.startLesson}
        variant="primary"
        size="lg"
        href={card.href}
        endContent={<Icon icon={ArrowRight} size="md" />}
        style={{
          height: "3.25rem",
          paddingInline: "var(--spacing-6)",
          borderRadius: "1rem",
          fontSize: "1.06rem",
        }}
      />
    </HStack>
  );
}

const STEP: CSSProperties = { flex: 1, height: "0.56rem", borderRadius: "var(--radius-full)" };

const STEP_STATE: Record<LessonCard["steps"][number]["state"], CSSProperties> = {
  done: { backgroundColor: "var(--color-accent)" },
  current: { border: "0.125rem solid var(--color-accent)" },
  ahead: { backgroundColor: "var(--color-border)" },
};
