// The packages on sale, by the kind of lesson.
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { ShopViewProps } from "./contract.ts";

export function ShopView({ groups, buy }: ShopViewProps): JSX.Element {
  const text = useText();
  return (
    <VStack gap={4}>
      {groups.map((group) => (
        <VStack key={group.kind} gap={2}>
          <Heading level={3}>{group.kind === "group" ? text.shopGroup : text.shopIndividual}</Heading>
          <List hasDividers>
            {group.items.map((item) => (
              <ListItem
                key={item.id}
                label={item.name}
                description={item.perLesson}
                endContent={
                  <HStack gap={3} vAlign="center">
                    <Text weight="semibold">{item.price}</Text>
                    <Button label={text.shopBuy} onClick={() => buy(item.id)} />
                  </HStack>
                }
              />
            ))}
          </List>
        </VStack>
      ))}
    </VStack>
  );
}
