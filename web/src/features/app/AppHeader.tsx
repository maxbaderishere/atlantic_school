// Main header of every page, a floating dark bar: the school (leads to the modes), the studio menu with
// both editors, the gallery and the teacher panel, the theme toggle and the account menu.
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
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
import { SchoolLogo, SchoolMark } from "../../components/SchoolLogo.tsx";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useThemeMode } from "../../shared/theme-mode.tsx";
import { STAFF_ROLES, hasRole, useSession } from "../auth/session.tsx";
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
  const { pathname } = useLocation();
  const compact = useMediaQuery("(max-width: 48rem)");
  // An editor and a phone have no room for links: the studio menu holds them
  const hasPlaces = compact || isEditorPath(pathname);
  const { resolvedMode, toggleMode } = useThemeMode();

  const themeToggle = (
    <IconButton
      label={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      tooltip={resolvedMode === "dark" ? text.themeLight : text.themeDark}
      icon={<Icon icon={resolvedMode === "dark" ? SunIcon : MoonIcon} size="md" />}
      variant="nav"
      size="lg"
      onClick={toggleMode}
    />
  );

  let navItems: ReactNode = null;
  let account: ReactNode = null;
  if (state.status === "signedIn") {
    const isStaff = hasRole(state, STAFF_ROLES);
    navItems = (
      <HStack gap={2} align="center">
        {compact ? null : divider}
        <StudioMenu hasPlaces={hasPlaces} isStaff={isStaff} />
        {hasPlaces ? null : (
          <TopNavItem
            label={text.gallery}
            href="/gallery"
            as={AppLink}
            isSelected={pathname.startsWith("/gallery")}
          />
        )}
        {/* Only teachers and admins; the server enforces rights, this only hides the link */}
        {!hasPlaces && isStaff ? (
          <TopNavItem
            label={text.teacherPanel}
            href="/teacher"
            as={AppLink}
            isSelected={pathname.startsWith("/teacher")}
          />
        ) : null}
      </HStack>
    );
    account = (
      <HStack gap={1} align="center">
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
        <AppLink href="/" aria-label="Atlantic School" style={{ textDecoration: "none" }}>
          {compact ? <SchoolMark width="1.9rem" /> : <SchoolLogo onDark />}
        </AppLink>
      }
      startContent={navItems}
      endContent={account}
    />
  );
}
