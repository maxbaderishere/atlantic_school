// The choice of an avatar: what is picked and saved. The dialog itself is AvatarPickerView.
import { useState } from "react";
import type { JSX } from "react";

import { avatars } from "../../components/avatars.ts";
import type { AvatarId } from "../../core/account.ts";
import { AvatarPickerView } from "./views/AvatarPickerView.tsx";

interface Props {
  current: AvatarId;
  save: (avatar: AvatarId) => Promise<void>;
  close: () => void;
}

const choices = Object.keys(avatars) as AvatarId[];

export function AvatarPicker({ current, save, close }: Props): JSX.Element {
  const [choice, setChoice] = useState(current);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async (): Promise<void> => {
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

  return (
    <AvatarPickerView
      choices={choices}
      choice={choice}
      choose={(avatar) => {
        setChoice(avatar);
        setFailed(false);
      }}
      canSave={choice !== current}
      isBusy={busy}
      hasFailed={failed}
      save={() => void submit()}
      close={() => {
        if (!busy) close();
      }}
    />
  );
}
