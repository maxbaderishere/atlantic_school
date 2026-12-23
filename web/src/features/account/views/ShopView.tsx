// The packages on sale, by the kind of lesson.
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import { useNarrow } from "../../teacher/use-narrow.ts";
import type { ShopViewProps } from "./contract.ts";

export function ShopView({ groups, buy }: ShopViewProps): JSX.Element {
  const text = useText();
  const narrow = useNarrow();
  return (
    <VStack gap={4}>
      {groups.map((group) => (
        <VStack key={group.kind} gap={2}>
          <Heading level={3}>{group.kind === "group" ? text.shopGroup : text.shopIndividual}</Heading>
          <List hasDividers>
            {group.items.map((item) => (
              <ListItem
                key={item.id}
                // nodes, not strings: a string is cut to one line, and a phone shows too little of it
                label={<Text>{item.name}</Text>}
                description={
                  <Text type="supporting" color="secondary">
                    {item.perLesson}
                  </Text>
                }
                endContent={
                  <Stack
                    direction={narrow ? "vertical" : "horizontal"}
                    gap={narrow ? 1 : 3}
                    align={narrow ? "end" : "center"}
                  >
                    <Text weight="semibold">{item.price}</Text>
                    <Button label={text.shopBuy} onClick={() => buy(item.id)} />
                  </Stack>
                }
              />
            ))}
          </List>
        </VStack>
      ))}
    </VStack>
  );
}
