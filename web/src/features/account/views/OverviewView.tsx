// The overview of the account: the nearest lesson, the balance, the course to go on with, the last
// projects and the way to the panel.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { fillIn } from "../../../core/shared/ui-text.ts";
import { useText } from "../../../shared/i18n.tsx";
import { BalanceView } from "./BalanceView.tsx";
import type { OverviewViewProps } from "./contract.ts";
import { RemoteBlock } from "./RemoteBlock.tsx";

export function OverviewView({ next, balance, course, projects, panelHref }: OverviewViewProps): JSX.Element {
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
      <Card padding={4} elevation="low">
        <VStack gap={3}>
          <Heading level={2}>{text.continueCourse}</Heading>
          <RemoteBlock data={course}>
            {(step) =>
              step ? (
                <VStack gap={2} align="start">
                  <Text type="supporting" color="secondary">
                    {step.course}
                  </Text>
                  <Text weight="semibold">{step.title}</Text>
                  <Text type="supporting" color="secondary">
                    {fillIn(text.courseStepsDone, { done: step.done, total: step.total })}
                  </Text>
                  <Button
                    variant="run"
                    size="lg"
                    label={step.isStarted ? text.continueLesson : text.startLesson}
                    href={step.href}
                  />
                </VStack>
              ) : (
                <Text>{text.coursesDone}</Text>
              )
            }
          </RemoteBlock>
        </VStack>
      </Card>
      <Card padding={4} elevation="low">
        <VStack gap={3}>
          <Heading level={2}>{text.lastProjects}</Heading>
          <RemoteBlock data={projects}>
            {(cards) =>
              cards.length === 0 ? (
                <Text color="secondary">{text.noProjectsYet}</Text>
              ) : (
                <List edge="flush" hasDividers>
                  {cards.map((card) => (
                    <ListItem
                      key={card.id}
                      // Nodes, not strings: a string is cut to one line
                      label={<Text>{card.name}</Text>}
                      description={
                        <Text type="supporting" color="secondary">
                          {card.details}
                        </Text>
                      }
                      onClick={card.open}
                    />
                  ))}
                </List>
              )
            }
          </RemoteBlock>
        </VStack>
      </Card>
      {panelHref ? (
        <HStack>
          <Button variant="studio" size="lg" label={text.teacherPanel} href={panelHref} />
        </HStack>
      ) : null}
    </VStack>
  );
}
