// The student's own payments, the newest first.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import { useNarrow } from "../../teacher/use-narrow.ts";
import type { MyPaymentsViewProps } from "./contract.ts";

export function MyPaymentsView(props: MyPaymentsViewProps): JSX.Element | null {
  const text = useText();
  const narrow = useNarrow();
  if (props.status === "ready" && props.rows.length === 0) {
    return null;
  }
  return (
    <VStack gap={2}>
      <Heading level={3}>{text.myPayments}</Heading>
      {props.status === "failed" ? (
        <Banner
          role="alert"
          status="error"
          title={text.myPaymentsFailed}
          endContent={<Button label={text.shopReload} clickAction={props.retry} />}
        />
      ) : (
        <List hasDividers>
          {props.rows.map((row) => (
            <ListItem
              key={row.id}
              // nodes, not strings: a string is cut to one line, and a phone shows too little of it
              label={<Text>{row.name}</Text>}
              description={
                <Text type="supporting" color="secondary">
                  {row.details}
                </Text>
              }
              endContent={
                <Stack
                  direction={narrow ? "vertical" : "horizontal"}
                  gap={narrow ? 1 : 3}
                  align={narrow ? "end" : "center"}
                >
                  <Text type="supporting">{row.status}</Text>
                  {row.resume ? <Button label={text.payContinue} onClick={row.resume} /> : null}
                </Stack>
              }
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
