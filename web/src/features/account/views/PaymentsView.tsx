// The balance section: what is left, then buying lessons.
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { BalanceView } from "./BalanceView.tsx";
import type { PaymentsViewProps } from "./contract.ts";

export function PaymentsView({ balance, shop }: PaymentsViewProps): JSX.Element {
  return (
    <VStack gap={5}>
      {balance ? <BalanceView {...balance} /> : null}
      {shop}
    </VStack>
  );
}
