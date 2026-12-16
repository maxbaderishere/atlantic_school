// Confirmation for a series of lessons: which of them the action is for, this one or this and the
// following ones. A single lesson asks with a plain AlertDialog instead (LessonCard).
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { JSX } from "react";

import type { Scope } from "../../../core/shared/panel-api.ts";
import { useText } from "../../../shared/i18n.tsx";

export interface ScopeDialogProps {
  title: string;
  body: string;
  actionLabel: string;
  keepLabel: string;
  isBusy: boolean;
  onConfirm: (scope: Scope) => void;
  onClose: () => void;
}

export function ScopeDialog({
  title,
  body,
  actionLabel,
  keepLabel,
  isBusy,
  onConfirm,
  onClose,
}: ScopeDialogProps): JSX.Element {
  const text = useText();
  const [scope, setScope] = useState<Scope>("one");
  return (
    <Dialog isOpen onOpenChange={(open) => (open ? undefined : onClose())} purpose="form" width={440}>
      <DialogHeader title={title} onOpenChange={(open) => (open ? undefined : onClose())} />
      <VStack gap={3} padding={4}>
        <Text>{body}</Text>
        <RadioList label={text.scopeLabel} value={scope} onChange={(value) => setScope(value as Scope)}>
          <RadioListItem value="one" label={text.scopeOne} />
          <RadioListItem value="following" label={text.scopeFollowing} />
        </RadioList>
        <HStack gap={2} hAlign="end">
          <Button label={keepLabel} variant="ghost" onClick={onClose} />
          <Button
            label={actionLabel}
            variant="destructive"
            isLoading={isBusy}
            onClick={() => onConfirm(scope)}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
