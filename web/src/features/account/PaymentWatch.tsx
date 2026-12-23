// The states of one payment's screen: what the server says about it, the time of its Pix code and
// the copying of the code.
import { useEffect, useState } from "react";
import type { JSX } from "react";

import type { Payment } from "../../core/account.ts";
import { useWatchedPayment } from "./use-watched-payment.ts";
import { PaymentStatusView } from "./views/PaymentStatusView.tsx";

export interface PaymentWatchProps {
  publicId: string;
  known: Payment | undefined;
  /** The price that was on the screen when the server asked another one. */
  priceWas?: string | undefined;
  /** Keep it stable. */
  load: (publicId: string) => Promise<Payment | null>;
  /** The payment is no longer pending. Keep it stable. */
  onSettled: (status: Payment["status"]) => void;
  /** How to start over after this payment; undefined when there is no way. */
  retryFor: (payment: Payment) => (() => void) | undefined;
}

export function PaymentWatch(props: PaymentWatchProps): JSX.Element {
  const { onSettled, retryFor } = props;
  const { payment, missing, offline } = useWatchedPayment(props.load, props.publicId, props.known);
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  // The time of the Pix code that has run out
  const [timeUp, setTimeUp] = useState<number | null>(null);

  const status = payment?.status;
  useEffect(() => {
    if (status && status !== "pending") {
      onSettled(status);
    }
  }, [status, onSettled]);

  const expiresAt = payment?.checkout?.kind === "pix" ? Date.parse(payment.checkout.expires_at) : null;
  useEffect(() => {
    if (expiresAt === null) {
      return;
    }
    const timer = setTimeout(() => setTimeUp(expiresAt), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt]);

  const copy = async (code: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };

  const over = status === "expired" || status === "failed" || status === "cancelled";
  return (
    <PaymentStatusView
      payment={payment}
      priceWas={props.priceWas}
      missing={missing}
      offline={offline}
      codeOver={expiresAt !== null && timeUp === expiresAt}
      copied={copied}
      copy={(code) => void copy(code)}
      retry={payment && over ? retryFor(payment) : undefined}
    />
  );
}
