// Main header of every page: school brand mark (leads to the modes), the gallery, the teacher panel,
// quick theme toggle, language selector, and account menu.
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { useMediaQuery } from "@astryxdesign/core/hooks";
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
  const compact = useMediaQuery("(max-width: 48rem)");
  const editor = pathname === "/blocks" ? "McConstructor" : pathname === "/ide" ? "Python MC" : null;
  const { resolvedMode, toggleMode } = useThemeMode();

  const themeToggle = (
    <IconButton
      label={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      tooltip={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      icon={<Icon icon={resolvedMode === "dark" ? SunIcon : MoonIcon} size="md" />}
      variant="ghost"
      size="lg"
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
      <HStack gap={3} align="center">
        {themeToggle}
        <Divider orientation="vertical" />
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
        <HStack align="center" gap={5}>
          <AppLink href="/" style={{ textDecoration: "none" }}>
            <SchoolLogo compact={compact} />
          </AppLink>
          {editor && !compact && (
            <>
              <Divider orientation="vertical" />
              <Text style={{ fontSize: "1.25rem", fontWeight: 750, letterSpacing: "-0.04em" }}>{editor}</Text>
            </>
          )}
        </HStack>
      }
      startContent={navItems}
      endContent={account}
    />
  );
}
