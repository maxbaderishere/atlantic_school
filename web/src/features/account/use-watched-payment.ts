// Follows one payment: asks the server about it while it is pending. Only the server's status counts,
// neither the way back from the provider's page nor the clock say that money came or did not.
import { useEffect, useState } from "react";

import type { Payment } from "../../core/account.ts";

const POLL_MS = 3000;

export interface WatchedPayment {
  /** Undefined until the server has told. */
  payment: Payment | undefined;
  /** There is no such payment. */
  missing: boolean;
  /** The last request did not get through. */
  offline: boolean;
}

/**
 * Stops asking when the payment is no longer pending or the caller unmounts; a hidden tab does not
 * ask. A new payment needs a new caller (key it by the payment's id).
 * @param load Gets the payment, null when there is none; keep it stable.
 * @param known The payment as it was just received: then the first question waits its turn.
 */
export function useWatchedPayment(
  load: (publicId: string) => Promise<Payment | null>,
  publicId: string,
  known: Payment | undefined,
): WatchedPayment {
  const [watched, setWatched] = useState<WatchedPayment>({ payment: known, missing: false, offline: false });

  useEffect(() => {
    if (known && known.status !== "pending") {
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      timer = setTimeout(() => void ask(), POLL_MS);
    };
    const ask = async (): Promise<void> => {
      if (document.hidden) {
        next();
        return;
      }
      try {
        const payment = await load(publicId);
        if (!active) {
          return;
        }
        if (payment === null) {
          setWatched({ payment: undefined, missing: true, offline: false });
          return;
        }
        setWatched({ payment, missing: false, offline: false });
        if (payment.status !== "pending") {
          return;
        }
      } catch {
        if (!active) {
          return;
        }
        setWatched((current) => ({ ...current, offline: true }));
      }
      next();
    };
    if (known) {
      next();
    } else {
      void ask();
    }
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load, publicId, known]);

  return watched;
}
