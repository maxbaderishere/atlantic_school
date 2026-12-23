// The dialog with the avatars: a preview, the choices and Save.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import type { JSX } from "react";

import { avatars } from "../../../components/avatars.ts";
import { useText } from "../../../shared/i18n.tsx";
import type { AvatarPickerViewProps } from "./contract.ts";

export function AvatarPickerView({
  choices,
  choice,
  choose,
  canSave,
  isBusy,
  hasFailed,
  save,
  close,
}: AvatarPickerViewProps): JSX.Element {
  const text = useText();
  const avatar = avatars[choice];
  const change = (open: boolean): void => {
    if (!open) close();
  };

  return (
    <Dialog isOpen onOpenChange={change} width="32rem" purpose="form" maxHeight="94dvh">
      <DialogHeader title={text.avatarPick} onOpenChange={change} />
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
                isDisabled={isBusy}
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
                onClick={() => choose(id)}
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
        {hasFailed && <Banner role="alert" status="error" title={text.avatarFailed} />}
        <HStack gap={3} justify="end">
          <Button variant="studio" size="lg" label={text.cancel} isDisabled={isBusy} onClick={close} />
          <Button
            variant="run"
            size="lg"
            label={text.save}
            isDisabled={!canSave}
            isLoading={isBusy}
            onClick={save}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
