// The balance section of a student: what is left, buying lessons and the history.
import { useCallback, useState } from "react";
import type { JSX } from "react";
import { Navigate } from "react-router";

import { useAccount } from "./account-context.ts";
import { ShopSection } from "./ShopSection.tsx";
import { useBalance } from "./use-balance.ts";
import { useHistory } from "./use-history.ts";
import { PaymentsView } from "./views/PaymentsView.tsx";

function StudentPayments(): JSX.Element {
  const { api, attemptRef } = useAccount();
  // Grows with every payment that turns out paid: the balance is then asked for again
  const [paid, setPaid] = useState(0);
  const countPaid = useCallback(() => setPaid((count) => count + 1), []);
  const balance = useBalance(api.balance, paid);
  const history = useHistory(api, paid);
  // The history needs the balance too, so it failed with it: one retry is for the two
  const retryBoth = (retryBalance: () => Promise<void>) => (): Promise<void> => {
    if (history.status === "failed") {
      history.retry();
    }
    return retryBalance();
  };

  return (
    <PaymentsView
      balance={balance?.status === "failed" ? { ...balance, retry: retryBoth(balance.retry) } : balance}
      shop={<ShopSection api={api} onPaid={countPaid} attemptRef={attemptRef} />}
      // Only once lessons are known to be counted
      history={balance?.status === "ready" ? history : null}
    />
  );
}

export function PaymentsPage(): JSX.Element {
  const { session } = useAccount();
  // Teachers and admins have no balance
  return session.user.role === "student" ? <StudentPayments /> : <Navigate to="/account/profile" replace />;
}
