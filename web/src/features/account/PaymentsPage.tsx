// The balance section of a student: what is left and buying lessons.
import { useCallback, useState } from "react";
import type { JSX } from "react";
import { Navigate } from "react-router";

import { useAccount } from "./account-context.ts";
import { ShopSection } from "./ShopSection.tsx";
import { useBalance } from "./use-balance.ts";
import { PaymentsView } from "./views/PaymentsView.tsx";

function StudentPayments(): JSX.Element {
  const { api, attemptRef } = useAccount();
  // Grows with every payment that turns out paid: the balance is then asked for again
  const [paid, setPaid] = useState(0);
  const countPaid = useCallback(() => setPaid((count) => count + 1), []);
  const balance = useBalance(api.balance, paid);

  return (
    <PaymentsView
      balance={balance}
      shop={<ShopSection api={api} onPaid={countPaid} attemptRef={attemptRef} />}
      history={null}
    />
  );
}

export function PaymentsPage(): JSX.Element {
  const { session } = useAccount();
  // Teachers and admins have no balance
  return session.user.role === "student" ? <StudentPayments /> : <Navigate to="/account" replace />;
}
