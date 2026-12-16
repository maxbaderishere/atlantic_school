// An error of a lesson request: one sentence, and under it who is busy and when (a conflict).
import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import type { LessonProblem } from "./lesson-errors.ts";

export function ProblemBanner({ problem }: { problem: LessonProblem }): JSX.Element {
  return (
    <Banner
      role="alert"
      status="error"
      title={problem.message}
      collapsible={false}
      description={
        problem.lines.length > 0 ? (
          <VStack gap={1}>
            {problem.lines.map((line, index) => (
              <Text key={index} size="sm">
                {line}
              </Text>
            ))}
          </VStack>
        ) : undefined
      }
    />
  );
}
