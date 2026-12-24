// What the account hands to its pages.
import type { RefObject } from "react";
import { useOutletContext } from "react-router";

import type { createAccountApi } from "../../core/account.ts";
import type { Session } from "../../core/auth.ts";
import type { Attempt } from "./ShopSection.tsx";

type Api = ReturnType<typeof createAccountApi>;

export interface AccountContext {
  session: Session;
  api: Api;
  /** The last attempt to buy that has no payment on the screen yet. */
  attemptRef: RefObject<Attempt | null>;
}

export function useAccount(): AccountContext {
  return useOutletContext<AccountContext>();
}
