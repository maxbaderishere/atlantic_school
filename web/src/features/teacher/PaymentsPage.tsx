// /teacher/payments (admins only): the prices of the packages and who paid what.
import { VStack } from "@astryxdesign/core/VStack";
import { useMemo } from "react";
import type { JSX } from "react";

import { createSalesApi } from "../../core/account.ts";
import { useSignedIn } from "../auth/session.tsx";
import { PackagePrices } from "./PackagePrices.tsx";
import { PaymentList } from "./PaymentList.tsx";

export function PaymentsPage(): JSX.Element {
  const session = useSignedIn();
  const api = useMemo(() => createSalesApi(session), [session]);
  return (
    <VStack gap={6}>
      <PackagePrices api={api} />
      <PaymentList api={api} />
    </VStack>
  );
}
