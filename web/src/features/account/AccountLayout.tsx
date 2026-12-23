// The account: loads the profile once, shows it above the sections and hands it to the open one.
import { useEffect, useMemo, useRef } from "react";
import type { JSX } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";

import { createAccountApi } from "../../core/account.ts";
import { useText } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import type { AccountContext } from "./account-context.ts";
import { loadable } from "./loadable.ts";
import type { Attempt } from "./ShopSection.tsx";
import { AccountFrameView } from "./views/AccountFrameView.tsx";
import type { AccountFrameViewProps, SectionId } from "./views/contract.ts";

const OVERVIEW = "/account";

export function AccountLayout(): JSX.Element {
  const text = useText();
  const session = useSignedIn();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const api = useMemo(() => createAccountApi(session), [session]);
  const profile = useRemote(api.profile);
  // Lives here, not with the shop: leaving the section and coming back must not forget the key
  const attemptRef = useRef<Attempt | null>(null);

  useEffect(() => {
    document.title = `${text.accountTitle} — Atlantic School`;
  }, [text.accountTitle]);

  const isStudent = session.user.role === "student";
  const path = pathname.replace(/\/+$/, "");
  // The providers come back to /account?payment=<id>
  if (isStudent && path === OVERVIEW && new URLSearchParams(search).has("payment")) {
    return <Navigate to={{ pathname: `${OVERVIEW}/payments`, search }} replace />;
  }

  const section = (id: SectionId, label: string) => ({
    id,
    label,
    href: id === "overview" ? OVERVIEW : `${OVERVIEW}/${id}`,
  });
  const sections = [
    section("overview", text.sectionOverview),
    section("lessons", text.sectionLessons),
    section("progress", text.sectionProgress),
    ...(isStudent ? [section("payments", text.sectionPayments)] : []),
    section("settings", text.accountProfile),
  ];
  const current = sections.find((item) => item.href === path)?.id ?? "overview";

  const loaded = loadable(profile);
  const person: AccountFrameViewProps["person"] =
    loaded.status === "ready"
      ? {
          status: "ready",
          data: {
            name: loaded.data.name ?? loaded.data.mc_nick,
            role: loaded.data.role,
            avatar: loaded.data.avatar ?? session.user.avatar ?? "student",
          },
        }
      : loaded;
  const context: AccountContext = { session, api, profile, attemptRef };

  return (
    <AccountFrameView
      person={person}
      sections={sections}
      current={current}
      open={(href) => void navigate(href)}
    >
      <Outlet context={context} />
    </AccountFrameView>
  );
}
