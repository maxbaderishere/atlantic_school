// Main header, one and the same floating dark bar on every page: the school, the language, the theme
// toggle and the account menu. The places of the school are in the side menu (SchoolNav); a phone opens
// it from here. An editor has no side menu, so there the bar also holds the studio with those places.
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { TopNav } from "@astryxdesign/core/TopNav";
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import type { JSX, ReactNode } from "react";
import { useLocation } from "react-router";

import { AccountMenu } from "../../components/AccountMenu.tsx";
import { LocaleMenu } from "../../components/LocaleMenu.tsx";
import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { SchoolLogo, SchoolMark } from "../../components/SchoolLogo.tsx";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useThemeMode } from "../../shared/theme-mode.tsx";
import { STAFF_ROLES, hasRole, useSession } from "../auth/session.tsx";
import { SchoolNavButton } from "./SchoolNav.tsx";
import { StudioMenu, isEditorPath } from "./StudioMenu.tsx";

const divider = (
  <Divider
    orientation="vertical"
    style={{ height: "var(--spacing-6)", backgroundColor: "var(--school-bar-line)" }}
  />
);

export function AppHeader(): JSX.Element {
  const { state, signOut } = useSession();
  const text = useText();
  const isEditor = isEditorPath(useLocation().pathname);
  const compact = useMediaQuery("(max-width: 48rem)");
  const { resolvedMode, toggleMode } = useThemeMode();
  const isSignedIn = state.status === "signedIn";

  const themeToggle = (
    <IconButton
      label={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      tooltip={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      icon={<Icon icon={resolvedMode === "dark" ? SunIcon : MoonIcon} size="md" />}
      variant="nav"
      size="lg"
      onClick={toggleMode}
      style={
        compact
          ? undefined
          : { border: "1px solid var(--school-bar-line)", backgroundColor: "var(--school-bar-hover)" }
      }
    />
  );

  let account: ReactNode = null;
  if (isSignedIn) {
    account = (
      <HStack gap={compact ? 1 : 3} align="center">
        {/* A phone has no room for it: the account menu holds the language too */}
        {compact ? null : <LocaleMenu />}
        {themeToggle}
        <AccountMenu user={state.session.user} onSignOut={() => void signOut()} />
      </HStack>
    );
  } else if (state.status !== "loading") {
    account = (
      <HStack gap={2} align="center">
        {themeToggle}
        <LocaleSwitcher />
        <Button label={text.signIn} href="/login" variant="primary" size="sm" />
      </HStack>
    );
  }

  return (
    <TopNav
      heading={
        <HStack gap={1} align="center">
          {isSignedIn && compact && !isEditor ? <SchoolNavButton /> : null}
          <AppLink href="/" aria-label="Atlantic School" style={{ textDecoration: "none" }}>
            {compact ? <SchoolMark width="1.9rem" /> : <SchoolLogo onDark />}
          </AppLink>
        </HStack>
      }
      startContent={
        isSignedIn && isEditor ? (
          <HStack gap={2} align="center">
            {compact ? null : divider}
            <StudioMenu isStaff={hasRole(state, STAFF_ROLES)} />
          </HStack>
        ) : null
      }
      endContent={account}
    />
  );
}
