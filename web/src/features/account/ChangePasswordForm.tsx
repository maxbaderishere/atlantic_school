// The change of the password: what is typed, checked and answered. The form itself is PasswordView.
import { useState } from "react";

import type { createAccountApi } from "../../core/account.ts";
import { MAX_PASSWORD, validPasswordLength } from "../../core/auth.ts";
import { useText } from "../../shared/i18n.tsx";
import type { PasswordViewProps } from "./views/contract.ts";

type Field = Parameters<PasswordViewProps["change"]>[0];

export function usePasswordForm(
  changePassword: ReturnType<typeof createAccountApi>["changePassword"],
): PasswordViewProps {
  const text = useText();
  const [values, setValues] = useState<Record<Field, string>>({ current: "", next: "", confirmation: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const { current, next, confirmation } = values;

  async function send(): Promise<void> {
    if (sending) {
      return;
    }
    if (!current) {
      setError(text.accountCurrentPasswordRequired);
      return;
    }
    if (Array.from(current).length > MAX_PASSWORD || !validPasswordLength(next)) {
      setError(text.badPassword);
      return;
    }
    if (next !== confirmation) {
      setError(text.passwordsDiffer);
      return;
    }

    setSending(true);
    setError("");
    setSaved(false);
    try {
      const failure = await changePassword(current, next, text);
      if (failure) {
        setError(failure);
      } else {
        setValues({ current: "", next: "", confirmation: "" });
        setSaved(true);
      }
    } catch {
      setError(text.serverDown);
    } finally {
      setSending(false);
    }
  }

  return {
    ...values,
    change: (field, value) => {
      setValues((old) => ({ ...old, [field]: value }));
      setError("");
      setSaved(false);
    },
    error,
    isSaved: saved,
    isBusy: sending,
    submit: () => void send(),
  };
}
