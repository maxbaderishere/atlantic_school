// The form of "about me": what is typed, sent and answered. The form itself is AboutFormView.
import { useState } from "react";
import type { JSX } from "react";

import type { Profile, ProfileUpdate } from "../../core/account.ts";
import { localDateKey } from "../../core/shared/schedule-dates.ts";
import { useText } from "../../shared/i18n.tsx";
import type { AboutValues } from "./views/contract.ts";
import { AboutFormView } from "./views/AboutFormView.tsx";

interface Props {
  profile: Profile;
  /** Rejects when it was not saved. */
  save: (changes: ProfileUpdate) => Promise<void>;
  cancel: () => void;
}

export function AboutForm({ profile, save, cancel }: Props): JSX.Element {
  const text = useText();
  const isStudent = profile.role === "student";
  const [values, setValues] = useState<AboutValues>({
    name: profile.name ?? "",
    birthDate: profile.birth_date ?? "",
    gender: profile.gender ?? "none",
  });
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (): Promise<void> => {
    if (isBusy) {
      return;
    }
    setBusy(true);
    setError("");
    const name = values.name.trim() || null;
    try {
      await save(
        isStudent
          ? {
              name,
              birth_date: values.birthDate || null,
              gender: values.gender === "none" ? null : values.gender,
            }
          : { name },
      );
    } catch {
      setError(text.profileSaveFailed);
      setBusy(false);
    }
  };

  return (
    <AboutFormView
      values={values}
      change={(changes) => {
        setValues((old) => ({ ...old, ...changes }));
        setError("");
      }}
      isStudent={isStudent}
      today={localDateKey(new Date())}
      error={error}
      isBusy={isBusy}
      submit={() => void submit()}
      cancel={cancel}
    />
  );
}
