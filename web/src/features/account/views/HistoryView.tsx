// The history of the balance: a row for each change, the newest first.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { HistoryViewProps } from "./contract.ts";
import { RemoteBlock } from "./RemoteBlock.tsx";

export function HistoryView(props: HistoryViewProps): JSX.Element {
  const text = useText();
  return (
    <Card padding={4} elevation="low">
      <VStack gap={3}>
        <Heading level={2}>{text.historyTitle}</Heading>
        <RemoteBlock data={props}>
          {({ rows, more, isBusy, moreFailed }) =>
            rows.length === 0 ? (
              <Text color="secondary">{text.historyEmpty}</Text>
            ) : (
              <VStack gap={3}>
                <List edge="flush" hasDividers>
                  {rows.map((row) => (
                    <ListItem
                      key={row.id}
                      // A node, not a string: a string is cut to one line
                      label={<Text>{row.title}</Text>}
                      description={
                        <VStack gap={0.5}>
                          <Text type="supporting" color="secondary">
                            {row.date} · {row.after}
                          </Text>
                          {row.note ? <Text style={{ overflowWrap: "anywhere" }}>{row.note}</Text> : null}
                        </VStack>
                      }
                      endContent={
                        <Text weight="bold" color={row.isCredit ? "accent" : "primary"}>
                          {row.amount}
                        </Text>
                      }
                    />
                  ))}
                </List>
                {moreFailed ? <Banner role="alert" status="error" title={text.historyMoreFailed} /> : null}
                {more ? (
                  <HStack justify="center">
                    <Button variant="studio" label={text.historyMore} isLoading={isBusy} onClick={more} />
                  </HStack>
                ) : null}
              </VStack>
            )
          }
        </RemoteBlock>
      </VStack>
    </Card>
  );
}
