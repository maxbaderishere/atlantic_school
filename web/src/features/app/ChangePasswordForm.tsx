import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import type { FormEvent, JSX } from "react";

import type { createAccountApi } from "../../core/account.ts";
import { MAX_PASSWORD, validPasswordLength } from "../../core/auth.ts";
import { useText } from "../../shared/i18n.tsx";

interface Props {
  changePassword: ReturnType<typeof createAccountApi>["changePassword"];
}

export function ChangePasswordForm({ changePassword }: Props): JSX.Element {
  const text = useText();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setError(null);
    setSaved(false);
  };

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (sending) {
      return;
    }
    if (!current) {
      setError(text.accountCurrentPasswordRequired);
      return;
    }
    if (Array.from(current).length > MAX_PASSWORD || !validPasswordLength(password)) {
      setError(text.badPassword);
      return;
    }
    if (password !== confirmation) {
      setError(text.passwordsDiffer);
      return;
    }

    setSending(true);
    setError(null);
    setSaved(false);
    try {
      const failure = await changePassword(current, password, text);
      if (failure) {
        setError(failure);
      } else {
        setCurrent("");
        setPassword("");
        setConfirmation("");
        setSaved(true);
      }
    } catch {
      setError(text.serverDown);
    } finally {
      setSending(false);
    }
  }

  return (
    <form aria-label={text.accountChangePassword} onSubmit={(event) => void submit(event)}>
      <VStack gap={4}>
        <TextInput
          htmlName="current_password"
          type="password"
          size="lg"
          autoComplete="current-password"
          label={text.accountCurrentPassword}
          value={current}
          onChange={edit(setCurrent)}
          isDisabled={sending}
        />
        <TextInput
          htmlName="new_password"
          type="password"
          size="lg"
          autoComplete="new-password"
          label={text.accountNewPassword}
          description={text.passwordHint}
          value={password}
          onChange={edit(setPassword)}
          isDisabled={sending}
        />
        <TextInput
          htmlName="confirm_password"
          type="password"
          size="lg"
          autoComplete="new-password"
          label={text.accountConfirmPassword}
          value={confirmation}
          onChange={edit(setConfirmation)}
          isDisabled={sending}
        />
        {error ? <Banner role="alert" status="error" title={error} /> : null}
        {saved ? <Banner role="status" status="success" title={text.accountPasswordSaved} /> : null}
        <HStack>
          <Button
            type="submit"
            variant="run"
            size="lg"
            width="100%"
            label={text.accountSavePassword}
            isLoading={sending}
          />
        </HStack>
      </VStack>
    </form>
  );
}
