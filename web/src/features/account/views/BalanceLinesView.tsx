import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { BalanceLinesViewProps } from "./contract.ts";

export function BalanceLinesView({ lines }: BalanceLinesViewProps): JSX.Element {
  const text = useText();
  return (
    <VStack gap={2}>
      {lines.map((line) => (
        <HStack key={line.kind} gap={2} vAlign="center" wrap="wrap">
          <Text weight="semibold">{line.text}</Text>
          {line.few ? <Text color="secondary">{text.balanceFew}</Text> : null}
        </HStack>
      ))}
    </VStack>
  );
}
