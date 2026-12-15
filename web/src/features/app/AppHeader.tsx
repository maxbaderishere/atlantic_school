// Main header of every page: school brand mark, editor navigation for signed-in students,
// quick theme toggle, language selector, and account menu.
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { CommandLineIcon, CubeIcon, MoonIcon, PuzzlePieceIcon, SunIcon } from "@heroicons/react/24/outline";
import type { JSX, ReactNode } from "react";
import { useLocation } from "react-router";

import { AccountMenu } from "../../components/AccountMenu.tsx";
import { LocaleSwitcher } from "../../components/LocaleSwitcher.tsx";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useThemeMode } from "../../shared/theme-mode.tsx";
import { useSession } from "../auth/session.tsx";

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
          label="McConstructor"
          href="/blocks"
          as={AppLink}
          icon={<Icon icon={PuzzlePieceIcon} size="sm" />}
          isSelected={pathname.startsWith("/blocks")}
        />
        <TopNavItem
          label="Python IDE"
          href="/ide"
          as={AppLink}
          icon={<Icon icon={CommandLineIcon} size="sm" />}
          isSelected={pathname.startsWith("/ide")}
        />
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
        <TopNavHeading
          logo={<Icon icon={CubeIcon} color="accent" size="md" />}
          heading="Atlantic School"
          headingHref="/"
          as={AppLink}
        />
      }
      startContent={navItems}
      endContent={account}
    />
  );
}
