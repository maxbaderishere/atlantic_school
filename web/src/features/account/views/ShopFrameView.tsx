// The block of buying lessons, and the dialog of a purchase or a payment over it.
import { Card } from "@astryxdesign/core/Card";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Heading } from "@astryxdesign/core/Heading";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { ShopFrameViewProps } from "./contract.ts";

export function ShopFrameView({ children, dialog, closeDialog }: ShopFrameViewProps): JSX.Element {
  const text = useText();
  const change = (open: boolean): void => {
    if (!open) {
      closeDialog();
    }
  };
  return (
    <Card padding={4} elevation="low">
      <VStack gap={4}>
        <Heading level={2}>{text.shopTitle}</Heading>
        {children}
      </VStack>
      {dialog === null ? null : (
        <Dialog isOpen onOpenChange={change} purpose="form" width={420}>
          <DialogHeader title={text.payTitle} onOpenChange={change} />
          <VStack padding={4}>{dialog}</VStack>
        </Dialog>
      )}
    </Card>
  );
}
