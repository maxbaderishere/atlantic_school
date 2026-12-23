// The student's own payments, the newest first.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { MyPaymentsViewProps } from "./contract.ts";

export function MyPaymentsView(props: MyPaymentsViewProps): JSX.Element | null {
  const text = useText();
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
                <HStack gap={3} vAlign="center">
                  <Text type="supporting">{row.status}</Text>
                  {row.resume ? <Button label={text.payContinue} onClick={row.resume} /> : null}
                </HStack>
              }
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
