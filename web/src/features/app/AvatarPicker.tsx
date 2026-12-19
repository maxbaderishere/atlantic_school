import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import type { JSX } from "react";

import { avatars } from "../../components/avatars.ts";
import type { AvatarId } from "../../core/account.ts";
import { useText } from "../../shared/i18n.tsx";

interface Props {
  current: AvatarId;
  save: (avatar: AvatarId) => Promise<void>;
  close: () => void;
}

const choices = Object.keys(avatars) as AvatarId[];

export function AvatarPicker({ current, save, close }: Props): JSX.Element {
  const text = useText();
  const [choice, setChoice] = useState(current);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const avatar = avatars[choice];

  const submit = async () => {
    if (busy || current === choice) return;
    setBusy(true);
    setFailed(false);
    try {
      await save(choice);
      close();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  const dismiss = (open: boolean) => {
    if (!open && !busy) close();
  };

  return (
    <Dialog isOpen onOpenChange={dismiss} width="32rem" purpose="form" maxHeight="94dvh">
      <DialogHeader title={text.avatarPick} onOpenChange={dismiss} />
      <VStack gap={5} padding={5} isScrollable>
        <VStack
          gap={2}
          align="center"
          padding={3}
          style={{ backgroundColor: "var(--color-background-body)", borderRadius: "var(--radius-container)" }}
        >
          <img src={avatar.src} alt="" width={100} height={100} />
          <Text weight="semibold" aria-live="polite">
            {text[avatar.label]}
          </Text>
        </VStack>
        <Grid columns={5} gap={2} width="100%">
          {choices.map((id) => {
            const selected = id === choice;
            const item = avatars[id];
            return (
              <Button
                key={id}
                label={text[item.label]}
                aria-label={text[item.label]}
                aria-pressed={selected}
                variant="ghost"
                isDisabled={busy}
                style={{
                  width: "100%",
                  height: "auto",
                  aspectRatio: "1",
                  minWidth: 0,
                  padding: "var(--spacing-1)",
                  backgroundColor: selected
                    ? "var(--color-background-green)"
                    : "var(--color-background-body)",
                  border: selected ? "0.15rem solid var(--color-accent)" : "thin solid var(--color-border)",
                  borderRadius: "var(--radius-container)",
                }}
                onClick={() => {
                  setChoice(id);
                  setFailed(false);
                }}
              >
                <img
                  src={item.src}
                  alt=""
                  style={{ width: "100%", aspectRatio: "1", objectFit: "contain" }}
                />
              </Button>
            );
          })}
        </Grid>
        {failed && <Banner role="alert" status="error" title={text.avatarFailed} />}
        <HStack gap={3} justify="end">
          <Button variant="studio" size="lg" label={text.cancel} isDisabled={busy} onClick={close} />
          <Button
            variant="run"
            size="lg"
            label={text.save}
            isDisabled={choice === current}
            isLoading={busy}
            onClick={() => void submit()}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
