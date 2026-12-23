// The block of the lesson balance in the account.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import { BalanceLinesView } from "./BalanceLinesView.tsx";
import type { BalanceViewProps } from "./contract.ts";

export function BalanceView(props: BalanceViewProps): JSX.Element {
  const text = useText();
  return (
    <Card padding={4} elevation="low">
      <VStack gap={3}>
        <Heading level={2}>{text.balanceTitle}</Heading>
        {props.status === "failed" ? (
          <Banner
            role="alert"
            status="error"
            title={text.balanceLoadFailed}
            endContent={<Button label={text.tryAgain} clickAction={props.retry} />}
          />
        ) : (
          <>
            <BalanceLinesView lines={props.lines} />
            <Text type="supporting" color="secondary">
              {text.balanceRule}
            </Text>
          </>
        )}
      </VStack>
    </Card>
  );
}
