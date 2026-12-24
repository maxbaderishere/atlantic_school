// How many lessons are left; the whole sheet leads to their history.
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ArrowRight, ChevronRight, Wallet } from "lucide-react";
import type { JSX } from "react";

import type { Balance } from "../../core/account.ts";
import { useLocale } from "../../shared/i18n.tsx";
import type { Loadable } from "../account/views/contract.ts";
import { RemoteBlock } from "../account/views/RemoteBlock.tsx";
import { balanceCounts } from "./home-data.ts";
import type { BalanceCount } from "./home-data.ts";
import { Note, Sheet, SHEET_STYLE, SheetTitle } from "../../components/Sheet.tsx";

export function BalanceSheet({ balance }: { balance: Loadable<Balance | null> }): JSX.Element {
  const { locale, text } = useLocale();
  if (balance.status !== "ready") {
    return (
      <Sheet>
        <VStack gap={3}>
          <SheetTitle icon={Wallet}>{text.sectionPayments}</SheetTitle>
          <RemoteBlock data={balance} failedText={text.balanceLoadFailed}>
            {() => null}
          </RemoteBlock>
        </VStack>
      </Sheet>
    );
  }
  const counts = balance.data ? balanceCounts(balance.data, locale, text) : [];
  return (
    <ClickableCard label={text.homeBalanceHistory} href="/account/payments" padding={0} style={SHEET_STYLE}>
      <VStack height="100%" gap={4} justify="between">
        <HStack justify="between" align="center">
          <SheetTitle icon={Wallet}>{text.sectionPayments}</SheetTitle>
          <Icon icon={ChevronRight} size="sm" color="secondary" />
        </HStack>
        {counts.map((count) => (
          <Count key={count.kind} count={count} isOnly={counts.length === 1} />
        ))}
        <HStack gap={2} align="center">
          <Text weight="medium">{text.homeBalanceHistory}</Text>
          <Icon icon={ArrowRight} size="sm" color="secondary" />
        </HStack>
      </VStack>
    </ClickableCard>
  );
}

/** @param isOnly There is one kind of lessons: its number has the room to be large. */
function Count({ count, isOnly }: { count: BalanceCount; isOnly: boolean }): JSX.Element {
  return (
    <VStack gap={1}>
      <HStack gap={2} style={{ alignItems: "baseline" }}>
        <Text
          hasTabularNumbers
          style={{
            fontSize: isOnly ? "3rem" : "1.75rem",
            lineHeight: 1.1,
            fontWeight: 640,
            letterSpacing: "-0.04em",
          }}
        >
          {String(count.left).replace("-", "−")}
        </Text>{" "}
        <Text style={{ fontSize: isOnly ? "1.7rem" : "1.1rem", fontWeight: 600, letterSpacing: "-0.04em" }}>
          {count.unit}
        </Text>
      </HStack>
      <Note>{count.note}</Note>
    </VStack>
  );
}
