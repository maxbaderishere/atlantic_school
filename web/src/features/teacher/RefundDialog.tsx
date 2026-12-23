// The question before the money of a payment goes back: the sum, the lessons that are taken and
// the balance that stays, a debt in words. The balance is for the admin's eyes only: when it does
// not load, the refund is still possible.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useRef, useState } from "react";
import type { JSX } from "react";

import type { AdminPayment, createSalesApi } from "../../core/account.ts";
import { PanelApiError, personLabel } from "../../core/shared/panel-api.ts";
import type { Balance } from "../../core/shared/panel-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { formatMoney } from "../account/payment-text.ts";
import { describePanelError } from "./panel-errors.ts";
import { RemoteView } from "./RemoteView.tsx";
import { usePanelApi } from "./use-panel-api.ts";
import { useRemote } from "./use-remote.ts";

export interface RefundDialogProps {
  payment: AdminPayment;
  api: ReturnType<typeof createSalesApi>;
  /** Closed by the admin; `tried` when a refund was sent, so the list may be out of date. */
  onClose: (tried: boolean) => void;
  onRefunded: (refunded: AdminPayment) => void;
  /** The server says the payment is not paid any more. */
  onNotPaid: (message: string) => void;
}

/** True when the refund may be sent again: no answer came, or the provider or the server failed. */
function canRepeat(err: unknown): boolean {
  return err instanceof PanelApiError && (err.code === "network" || err.status >= 500);
}

export function RefundDialog({
  payment,
  api,
  onClose,
  onRefunded,
  onNotPaid,
}: RefundDialogProps): JSX.Element {
  const { text } = useLocale();
  const panel = usePanelApi();
  const studentId = payment.student.id;
  const load = useCallback(() => panel.balanceOf(studentId), [panel, studentId]);
  const { state, reload } = useRemote(load);
  const [error, setError] = useState<{ message: string; repeat: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  // The provider took the refund but has not finished it: the payment is still paid
  const [pending, setPending] = useState(false);
  const sending = useRef(false);

  const amount = formatMoney(payment.amount_cents, payment.currency);

  const close = (): void => {
    if (!sending.current) {
      onClose(pending || error !== null);
    }
  };

  const refund = async (): Promise<void> => {
    if (sending.current) {
      return;
    }
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const answer = await api.refund(payment.public_id);
      if (answer.status !== "paid") {
        onRefunded(answer);
        return;
      }
      setPending(true);
    } catch (err) {
      if (err instanceof PanelApiError && err.code === "payment_not_paid") {
        onNotPaid(describePanelError(err, text));
        return;
      }
      setError({ message: describePanelError(err, text), repeat: canRepeat(err) });
    }
    sending.current = false;
    setBusy(false);
  };

  const after = (balance: Balance): JSX.Element => {
    const left = balance[payment.lesson_kind].left;
    const rest = left - payment.lessons;
    return (
      <VStack gap={2}>
        <Text>{fillIn(text.sellRefundBalance, { left, after: rest })}</Text>
        {rest < 0 ? <Banner status="warning" title={text.sellRefundDebt} /> : null}
      </VStack>
    );
  };

  return (
    <Dialog isOpen onOpenChange={(open) => (open ? undefined : close())} purpose="form" width={420}>
      <DialogHeader title={text.sellRefundTitle} onOpenChange={(open) => (open ? undefined : close())} />
      <VStack gap={3} padding={4}>
        <Text>
          {fillIn(text.sellRefundBody, {
            who: personLabel(payment.student),
            amount,
            kind: payment.lesson_kind === "group" ? text.shopGroup : text.shopIndividual,
            lessons: payment.lessons,
          })}
        </Text>
        {pending ? (
          <>
            <Banner
              role="alert"
              status="info"
              title={text.sellRefundPending}
              description={text.sellRefundPendingHint}
            />
            <HStack hAlign="end">
              <Button label={text.close} onClick={close} />
            </HStack>
          </>
        ) : (
          <>
            {state.status === "failed" ? (
              <Banner
                status="warning"
                title={text.sellRefundNoBalance}
                endContent={<Button label={text.tryAgain} onClick={reload} />}
              />
            ) : (
              <RemoteView state={state} reload={reload}>
                {after}
              </RemoteView>
            )}
            {error ? (
              <Banner
                role="alert"
                status="error"
                title={error.message}
                description={error.repeat ? text.sellRefundRetry : undefined}
              />
            ) : null}
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button label={text.cancel} variant="ghost" isDisabled={busy} onClick={close} />
              <Button
                variant="destructive"
                label={fillIn(text.sellRefundConfirm, { amount })}
                isLoading={busy}
                isDisabled={state.status === "loading"}
                onClick={() => void refund()}
              />
            </HStack>
          </>
        )}
      </VStack>
    </Dialog>
  );
}
