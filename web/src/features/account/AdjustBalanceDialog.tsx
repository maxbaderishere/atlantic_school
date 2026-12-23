// The admin's dialog of a student's balance: what is left, and the form that adds or takes lessons.
// The dialog stays open after a record, so the admin sees the new balance. Lessons are recorded only
// next to a balance that is on the screen: after a lost answer it says whether they are there already.
// A record sent again unchanged carries the same Idempotency-Key, so the server does not add it twice.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";

import { newPaymentKey, withIdempotencyKey } from "../../core/account.ts";
import type { Balance, LessonKind } from "../../core/account.ts";
import { authorizedFetch } from "../../core/auth.ts";
import { createPanelApi, PanelApiError, personLabel } from "../../core/shared/panel-api.ts";
import type { Person } from "../../core/shared/panel-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { describePanelError } from "../teacher/panel-errors.ts";
import { RemoteView } from "../teacher/RemoteView.tsx";
import { usePanelApi } from "../teacher/use-panel-api.ts";
import { useRemote } from "../teacher/use-remote.ts";
import { balanceLines } from "./balance-text.ts";
import { BalanceLinesView } from "./views/BalanceLinesView.tsx";

/** The most lessons the server adds or takes at once, and the longest comment it keeps. */
const MAX_AMOUNT = 200;
const MAX_COMMENT = 200;

export interface AdjustBalanceDialogProps {
  person: Person;
  onClose: () => void;
  /** The balance as the server has it now; keep it stable, a new one loads the balance again. */
  onBalance: (personId: number, balance: Balance) => void;
}

/** A whole number from -200 to 200 except zero, or null. */
function parseAmount(value: string): number | null {
  if (!/^[+-]?\d+$/.test(value.trim())) {
    return null;
  }
  const amount = Number(value);
  return amount !== 0 && Math.abs(amount) <= MAX_AMOUNT ? amount : null;
}

/** True when the answer did not come or is not a refusal: the record itself may be there. */
function mayBeRecorded(err: unknown): boolean {
  return !(err instanceof PanelApiError) || err.code === "network" || err.status >= 500;
}

export function AdjustBalanceDialog({ person, onClose, onBalance }: AdjustBalanceDialogProps): JSX.Element {
  const { text, locale } = useLocale();
  const api = usePanelApi();
  const session = useSignedIn();
  // The keys of the records that were sent and not confirmed, by what they say
  const keys = useRef(new Map<string, string>());
  const load = useCallback(async () => {
    const balance = await api.balanceOf(person.id);
    onBalance(person.id, balance);
    return balance;
  }, [api, person.id, onBalance]);
  const { state, reload, refresh, update } = useRemote(load);
  const [kind, setKind] = useState<LessonKind>("group");
  const [amount, setAmount] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  // The server may have taken the record that failed
  const [uncertain, setUncertain] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  // A second click may arrive before the button is drawn as busy
  const sending = useRef(false);

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setError("");
    setDone(false);
  };

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (sending.current || state.status !== "ready") {
      return;
    }
    setError("");
    setUncertain(false);
    setDone(false);
    const lessons = parseAmount(amount);
    if (lessons === null) {
      setError(text.balanceAmountInvalid);
      return;
    }
    if (!comment.trim()) {
      setError(text.balanceCommentRequired);
      return;
    }
    sending.current = true;
    setBusy(true);
    const record = { lesson_kind: kind, amount: lessons, comment: comment.trim() };
    const said = JSON.stringify(record);
    const key = keys.current.get(said) ?? newPaymentKey();
    keys.current.set(said, key);
    try {
      const keyed = createPanelApi(withIdempotencyKey(authorizedFetch(session), key));
      const balance = await keyed.adjustBalance(person.id, record);
      // The same lessons recorded once more are a new record
      keys.current.delete(said);
      update(() => balance);
      onBalance(person.id, balance);
      setAmount("");
      setComment("");
      setDone(true);
    } catch (err) {
      setError(describePanelError(err, text));
      if (mayBeRecorded(err)) {
        setUncertain(true);
        await refresh();
      }
    }
    sending.current = false;
    setBusy(false);
  };

  const balanceView = (balance: Balance): JSX.Element =>
    balance.tracked ? (
      <BalanceLinesView lines={balanceLines(balance, locale, text)} />
    ) : (
      <Text color="secondary">{text.balanceUntracked}</Text>
    );

  const title = fillIn(text.balanceOfPerson, { who: personLabel(person) });
  return (
    <Dialog isOpen onOpenChange={(open) => (open ? undefined : onClose())} purpose="form" width={420}>
      <DialogHeader title={title} onOpenChange={(open) => (open ? undefined : onClose())} />
      <form onSubmit={(event) => void submit(event)}>
        <VStack gap={3} padding={4}>
          <RemoteView state={state} reload={reload} failedText={text.balanceLoadFailed}>
            {balanceView}
          </RemoteView>
          <Selector
            label={text.lessonKindLabel}
            options={[
              { value: "group", label: text.lessonKindGroup },
              { value: "individual", label: text.lessonKindIndividual },
            ]}
            value={kind}
            isDisabled={busy}
            onChange={(value) => {
              setKind(value as LessonKind);
              setDone(false);
            }}
          />
          <TextInput
            label={text.balanceAmount}
            description={text.balanceAmountHint}
            autoComplete="off"
            value={amount}
            isDisabled={busy}
            onChange={edit(setAmount)}
          />
          <TextInput
            label={text.balanceComment}
            description={text.balanceCommentHint}
            autoComplete="off"
            value={comment}
            isDisabled={busy}
            // The server counts characters, not UTF-16 units
            onChange={edit((value) => setComment(Array.from(value).slice(0, MAX_COMMENT).join("")))}
          />
          {error ? (
            <Banner
              role="alert"
              status="error"
              title={error}
              description={uncertain ? text.balanceMayBeRecorded : undefined}
            />
          ) : null}
          <Text size="sm" color="secondary" role="status">
            {done ? text.balanceRecorded : ""}
          </Text>
          <HStack gap={2} hAlign="end">
            <Button label={text.cancel} variant="ghost" onClick={onClose} />
            <Button
              type="submit"
              variant="primary"
              label={text.balanceRecord}
              isLoading={busy}
              isDisabled={state.status !== "ready"}
            />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
