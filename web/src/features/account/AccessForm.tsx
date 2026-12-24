// The form that changes the email, the login or the password: what is typed, checked and answered. The
// current password confirms each. The form itself is AccessFormView.
import { useState } from "react";
import type { JSX } from "react";

import type { ChangeResult, Refusal } from "../../core/account.ts";
import { validEmail, validPasswordLength, validUsername } from "../../core/auth.ts";
import { useText } from "../../shared/i18n.tsx";
import { AccessFormView } from "./views/AccessFormView.tsx";
import type { AccessId } from "./views/contract.ts";

interface Props {
  id: AccessId;
  /** There is no email yet: the form adds one. */
  isFirst: boolean;
  /** Sends the change; null when it is made. */
  save: (current: string, next: string) => Promise<ChangeResult>;
  cancel: () => void;
}

const RULES: Readonly<
  Record<AccessId, { clean: (typed: string) => string; isValid: (value: string) => boolean }>
> = {
  email: { clean: (typed) => typed.trim(), isValid: validEmail },
  username: { clean: (typed) => typed.trim().toLowerCase(), isValid: validUsername },
  password: { clean: (typed) => typed, isValid: validPasswordLength },
};

export function AccessForm({ id, isFirst, save, cancel }: Props): JSX.Element {
  const text = useText();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [areShown, setShown] = useState(false);
  const [isBusy, setBusy] = useState(false);
  // The rule was broken by what was sent: the field says so until it is changed
  const [isBroken, setBroken] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const { clean, isValid } = RULES[id];
  const value = clean(next);

  const submit = async (): Promise<void> => {
    if (isBusy) {
      return;
    }
    if (!isValid(value)) {
      setBroken(true);
      return;
    }
    if (!current) {
      setRefusal({ field: "current", error: text.accountCurrentPasswordRequired });
      return;
    }
    setBusy(true);
    setRefusal(null);
    try {
      const refused = await save(current, value);
      if (!refused) {
        return;
      }
      setRefusal(refused);
    } catch {
      setRefusal({ field: null, error: text.serverDown });
    }
    setBusy(false);
  };

  const errorOf = (field: Refusal["field"]): string => (refusal?.field === field ? refusal.error : "");
  return (
    <AccessFormView
      id={id}
      isFirst={isFirst}
      next={next}
      current={current}
      changeNext={(typed) => {
        setNext(typed);
        setBroken(false);
        setRefusal((old) => (old?.field === "next" ? null : old));
      }}
      changeCurrent={(typed) => {
        setCurrent(typed);
        setRefusal(null);
      }}
      rule={isBroken ? "broken" : isValid(value) ? "kept" : "open"}
      nextError={errorOf("next")}
      currentError={errorOf("current")}
      error={errorOf(null)}
      areShown={areShown}
      flipShown={() => setShown((shown) => !shown)}
      isBusy={isBusy}
      submit={() => void submit()}
      cancel={cancel}
    />
  );
}
