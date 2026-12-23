// The overview of the account: the nearest lesson, the balance and the way to the panel.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import { BalanceView } from "./BalanceView.tsx";
import type { OverviewViewProps } from "./contract.ts";
import { RemoteBlock } from "./RemoteBlock.tsx";

export function OverviewView({
  next,
  balance,
  panelHref,
}: Omit<OverviewViewProps, "course" | "projects">): JSX.Element {
  const text = useText();
  return (
    <VStack gap={5}>
      <Card padding={4} elevation="low">
        <VStack gap={3}>
          <Heading level={2}>{text.nextLesson}</Heading>
          <RemoteBlock data={next}>
            {(lesson) =>
              lesson ? (
                <VStack gap={1}>
                  <Text weight="semibold">{lesson.group}</Text>
                  <Text>{lesson.when}</Text>
                  <Text type="supporting" color="secondary">
                    {lesson.teacher}
                  </Text>
                  {lesson.state === "later" ? null : (
                    <Text weight="semibold" color="accent">
                      {lesson.state === "soon" ? text.nextLessonSoon : text.nextLessonNow}
                    </Text>
                  )}
                </VStack>
              ) : (
                <Text color="secondary">{text.accountNoLessons}</Text>
              )
            }
          </RemoteBlock>
        </VStack>
      </Card>
      {balance ? <BalanceView {...balance} /> : null}
      {panelHref ? (
        <HStack>
          <Button variant="studio" size="lg" label={text.teacherPanel} href={panelHref} />
        </HStack>
      ) : null}
    </VStack>
  );
}
