// One step of a lesson: its title and its text in Markdown (the image URLs are set by the core).
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Markdown } from "@astryxdesign/core/Markdown";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import type { LessonStep as Step } from "../../core/lessons/format.ts";
import { useLocale } from "../../shared/i18n.tsx";

export function LessonStep({ step, onBack }: { step: Step; onBack: () => void }): JSX.Element {
  const { locale, text } = useLocale();
  return (
    <VStack gap={3}>
      <Button variant="ghost" label={text.back} onClick={onBack} />
      <Heading level={3}>{step.title[locale]}</Heading>
      <Markdown headingLevelStart={3} density="compact">
        {step.body[locale]}
      </Markdown>
    </VStack>
  );
}
