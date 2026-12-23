// What the account hands to its sections.
import type { RefObject } from "react";
import { useOutletContext } from "react-router";

import type { createAccountApi } from "../../core/account.ts";
import type { Session } from "../../core/auth.ts";
import type { RemoteHandle } from "../teacher/use-remote.ts";
import type { Attempt } from "./ShopSection.tsx";

type Api = ReturnType<typeof createAccountApi>;

export interface AccountContext {
  session: Session;
  api: Api;
  profile: RemoteHandle<Awaited<ReturnType<Api["profile"]>>>;
  /** The last attempt to buy that has no payment on the screen yet. */
  attemptRef: RefObject<Attempt | null>;
}

export function useAccount(): AccountContext {
  return useOutletContext<AccountContext>();
}
