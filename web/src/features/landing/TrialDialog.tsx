// How a parent signs a child up for a trial lesson: a WhatsApp chat with the school.
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Icon } from "@astryxdesign/core/Icon";
import { VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { ChatBubbleOvalLeftEllipsisIcon } from "@heroicons/react/24/outline";
import type { JSX } from "react";

import type { LandingText } from "./landing-text.ts";

/** Opens a chat with this number and the message typed in; the parent only has to send it. */
function chatUrl(whatsapp: string, message: string): string {
  return `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

export interface TrialDialogProps {
  text: LandingText;
  /** The school's number as the parent sees it. */
  whatsapp: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export function TrialDialog({ text, whatsapp, isOpen, onOpenChange }: TrialDialogProps): JSX.Element {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={460}>
      <DialogHeader title={text.trialTitle} onOpenChange={onOpenChange} />
      <VStack gap={5} padding={4}>
        <Text as="p">{text.trialText}</Text>
        <Button
          label={text.trialChat}
          variant="primary"
          size="lg"
          width="100%"
          href={chatUrl(whatsapp, text.trialMessage)}
          target="_blank"
          rel="noopener noreferrer"
          icon={<Icon icon={ChatBubbleOvalLeftEllipsisIcon} size="md" />}
        />
        <VStack gap={1} hAlign="center">
          <Text color="secondary">{text.trialNumber}</Text>
          <Text size="lg" weight="semibold" hasTabularNumbers>
            {whatsapp}
          </Text>
        </VStack>
      </VStack>
    </Dialog>
  );
}
