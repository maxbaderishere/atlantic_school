// The balance section: what is left, buying lessons, then the history.
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { BalanceView } from "./BalanceView.tsx";
import type { PaymentsViewProps } from "./contract.ts";
import { HistoryView } from "./HistoryView.tsx";

export function PaymentsView({ balance, shop, history }: PaymentsViewProps): JSX.Element {
  return (
    <VStack gap={5}>
      {balance ? <BalanceView {...balance} /> : null}
      {shop}
      {history ? <HistoryView {...history} /> : null}
    </VStack>
  );
}
