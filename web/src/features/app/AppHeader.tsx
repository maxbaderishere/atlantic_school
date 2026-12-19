// Main header of every page: school brand mark (leads to the modes), the gallery, the teacher panel,
// quick theme toggle, language selector, and account menu.
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { TopNav, TopNavItem } from "@astryxdesign/core/TopNav";
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import type { JSX, ReactNode } from "react";
import { useLocation } from "react-router";

import { AccountMenu } from "../../components/AccountMenu.tsx";
import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { SchoolLogo } from "../../components/SchoolLogo.tsx";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useThemeMode } from "../../shared/theme-mode.tsx";
import { STAFF_ROLES, hasRole, useSession } from "../auth/session.tsx";

export function AppHeader(): JSX.Element {
  const { state, signOut } = useSession();
  const text = useText();
  const { pathname } = useLocation();
  const { resolvedMode, toggleMode } = useThemeMode();

  const themeToggle = (
    <IconButton
      label={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      tooltip={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      icon={<Icon icon={resolvedMode === "dark" ? SunIcon : MoonIcon} size="sm" />}
      variant="ghost"
      size="sm"
      onClick={toggleMode}
    />
  );

  let navItems: ReactNode = null;
  let account: ReactNode = null;
  if (state.status === "signedIn") {
    navItems = (
      <>
        <TopNavItem
          label={text.gallery}
          href="/gallery"
          as={AppLink}
          isSelected={pathname.startsWith("/gallery")}
        />
        {/* Only teachers and admins; the server enforces rights, this only hides the link */}
        {hasRole(state, STAFF_ROLES) ? (
          <TopNavItem
            label={text.teacherPanel}
            href="/teacher"
            as={AppLink}
            isSelected={pathname.startsWith("/teacher")}
          />
        ) : null}
      </>
    );
    account = (
      <HStack gap={2} align="center">
        {themeToggle}
        <AccountMenu user={state.session.user} onSignOut={() => void signOut()} />
      </HStack>
    );
  } else if (state.status !== "loading") {
    account = (
      <HStack gap={2} align="center">
        {themeToggle}
        <LocaleSwitcher />
        {pathname === "/login" ? null : (
          <Button label={text.signIn} href="/login" variant="primary" size="sm" />
        )}
      </HStack>
    );
  }

  return (
    <TopNav
      heading={
        <AppLink href="/" style={{ textDecoration: "none" }}>
          <SchoolLogo compact />
        </AppLink>
      }
      startContent={navItems}
      endContent={account}
    />
  );
}
