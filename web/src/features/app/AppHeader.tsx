// The main header of every page: the school (a link home) and the personal account. Signed in, the
// account menu (nick, language, log out); signed out, the language and "Sign in" (not on the login
// page itself). While the session is being checked, the end stays empty so it does not flicker.
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import type { JSX, ReactNode } from "react";
import { useLocation } from "react-router";

import { AccountMenu } from "../../components/AccountMenu.tsx";
import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useSession } from "../auth/session.tsx";

export function AppHeader(): JSX.Element {
  const { state, signOut } = useSession();
  const text = useText();
  const { pathname } = useLocation();

  let account: ReactNode = null;
  if (state.status === "signedIn") {
    account = <AccountMenu user={state.session.user} onSignOut={() => void signOut()} />;
  } else if (state.status !== "loading") {
    account = (
      <HStack gap={2} align="center">
        <LocaleSwitcher />
        {pathname === "/login" ? null : <Button label={text.signIn} href="/login" variant="secondary" />}
      </HStack>
    );
  }

  return (
    <TopNav
      heading={<TopNavHeading heading="Atlantic School" headingHref="/" as={AppLink} />}
      endContent={account}
    />
  );
}
