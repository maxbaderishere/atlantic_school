// The courses: for each, how many lessons are done, and every lesson with a way into it.
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { fillIn } from "../../../core/shared/ui-text.ts";
import { useText } from "../../../shared/i18n.tsx";
import type { CourseLesson, ProgressViewProps } from "./contract.ts";
import { RemoteBlock } from "./RemoteBlock.tsx";

export function ProgressView({ courses }: ProgressViewProps): JSX.Element {
  const text = useText();
  const state = ({ state: kind, done, total }: CourseLesson): string => {
    if (kind === "done") {
      return text.lessonDone;
    }
    if (kind === "new") {
      return text.courseLessonNew;
    }
    return `${text.courseLessonStarted} · ${fillIn(text.courseStepsDone, { done, total })}`;
  };

  return (
    <RemoteBlock data={courses}>
      {(list) => (
        <VStack gap={5}>
          {list.map((course) => (
            <Card key={course.id} padding={4} elevation="low">
              <VStack gap={3}>
                <VStack gap={1}>
                  <Heading level={2}>{course.name}</Heading>
                  <Text type="supporting" color="secondary">
                    {fillIn(text.courseLessonsDone, { done: course.done, total: course.total })}
                  </Text>
                </VStack>
                <List edge="flush" hasDividers>
                  {course.lessons.map((lesson) => (
                    <ListItem
                      key={lesson.id}
                      // Nodes, not strings: a string is cut to one line
                      label={<Text>{lesson.title}</Text>}
                      description={
                        <Text type="supporting" color="secondary">
                          {state(lesson)}
                        </Text>
                      }
                      href={lesson.href}
                    />
                  ))}
                </List>
              </VStack>
            </Card>
          ))}
        </VStack>
      )}
    </RemoteBlock>
  );
}
