// The account: the title of the open page, and what its pages share.
import { useEffect, useMemo, useRef } from "react";
import type { JSX } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

import { createAccountApi } from "../../core/account.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
import type { AccountContext } from "./account-context.ts";
import type { Attempt } from "./ShopSection.tsx";
import { AccountFrameView } from "./views/AccountFrameView.tsx";

const ACCOUNT = "/account";

/** The titles of the pages, the same words as in the side menu. */
const TITLES: Readonly<Record<string, keyof UiText>> = {
  lessons: "homeSchedule",
  progress: "homeCourses",
  payments: "sectionPayments",
};

export function AccountLayout(): JSX.Element {
  const text = useText();
  const session = useSignedIn();
  const { pathname, search } = useLocation();
  const api = useMemo(() => createAccountApi(session), [session]);
  // Lives here, not with the shop: leaving the page and coming back must not forget the key
  const attemptRef = useRef<Attempt | null>(null);

  const path = pathname.replace(/\/+$/, "");
  const title = text[TITLES[path.slice(ACCOUNT.length + 1)] ?? "accountProfile"];
  useEffect(() => {
    document.title = `${title} — Atlantic School`;
  }, [title]);

  // The providers come back to /account?payment=<id>
  if (session.user.role === "student" && path === ACCOUNT && new URLSearchParams(search).has("payment")) {
    return <Navigate to={{ pathname: `${ACCOUNT}/payments`, search }} replace />;
  }

  const context: AccountContext = { session, api, attemptRef };
  return (
    <AccountFrameView title={title}>
      <Outlet context={context} />
    </AccountFrameView>
  );
}
