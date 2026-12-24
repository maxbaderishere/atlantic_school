// The menu of every page but the editors: a sheet at the side on a wide window, icons alone on a narrower one, and a
// drawer that opens from the header on a phone.
import { Divider } from "@astryxdesign/core/Divider";
import { DropdownMenu, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MobileNav } from "@astryxdesign/core/MobileNav";
import { SideNav, SideNavItem } from "@astryxdesign/core/SideNav";
import { VStack } from "@astryxdesign/core/VStack";
import {
  BookOpen,
  CalendarDays,
  CircleUserRound,
  CodeXml,
  Folder,
  GraduationCap,
  House,
  Images,
  Menu,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import type { ComponentType, JSX, MouseEvent, SVGProps } from "react";
import { useLocation } from "react-router";

import { useText } from "../../shared/i18n.tsx";
import { STAFF_ROLES, hasRole, useSession } from "../auth/session.tsx";
import { AllProjectsDialog } from "../home/AllProjectsDialog.tsx";
import { PROJECT_EDITORS } from "../home/project-editors.ts";

type Glyph = ComponentType<SVGProps<SVGSVGElement>>;

const icon = (glyph: Glyph) => <Icon icon={glyph} size="md" />;

/** Whether the open page is `href` or lies below it. */
function useIsOpen(): (href: string) => boolean {
  const { pathname } = useLocation();
  return (href) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

/** An item that leads to a page and is marked while that page is open. */
function PageItem({ label, glyph, href }: { label: string; glyph: Glyph; href: string }): JSX.Element {
  const isOpen = useIsOpen();
  return <SideNavItem label={label} icon={icon(glyph)} href={href} isSelected={isOpen(href)} />;
}

/** @param showProjects Opens "My projects". */
function NavItems({ showProjects }: { showProjects: () => void }): JSX.Element {
  const text = useText();
  const { state } = useSession();
  const isStaff = hasRole(state, STAFF_ROLES);
  return (
    <VStack gap={1} width="100%">
      <PageItem label={text.homeMain} glyph={House} href="/" />
      <PageItem label={text.homeCourses} glyph={BookOpen} href="/account/progress" />
      <PageItem label={text.homeSchedule} glyph={CalendarDays} href="/account/lessons" />
      <DropdownMenu
        menuWidth={220}
        renderTrigger={(trigger) => (
          <SideNavItem
            label={text.studio}
            icon={icon(CodeXml)}
            {...trigger}
            onClick={(event) => trigger.onClick(event as MouseEvent<HTMLElement>)}
          />
        )}
      >
        <DropdownMenuItem
          label={PROJECT_EDITORS.mcconstructor.name}
          icon={<Icon icon={PROJECT_EDITORS.mcconstructor.icon} size="sm" />}
          href="/blocks"
        />
        <DropdownMenuItem
          label={PROJECT_EDITORS.python.name}
          icon={<Icon icon={PROJECT_EDITORS.python.icon} size="sm" />}
          href="/ide"
        />
      </DropdownMenu>
      <SideNavItem label={text.myProjects} icon={icon(Folder)} onClick={showProjects} />
      <PageItem label={text.gallery} glyph={Images} href="/gallery" />
      {hasRole(state, ["student"]) ? (
        <PageItem label={text.sectionPayments} glyph={Wallet} href="/account/payments" />
      ) : null}
      {/* Only teachers and admins; the server enforces rights, this only hides the link */}
      {isStaff ? <PageItem label={text.teacherPanel} glyph={GraduationCap} href="/teacher" /> : null}
    </VStack>
  );
}

function ProfileItem(): JSX.Element {
  const text = useText();
  return (
    <VStack gap={2} width="100%">
      <Divider />
      <PageItem label={text.accountProfile} glyph={CircleUserRound} href="/account/profile" />
    </VStack>
  );
}

/** @param isRail Icons alone, their names in tooltips. */
export function SchoolSideNav({ isRail }: { isRail: boolean }): JSX.Element {
  const [hasProjects, setProjects] = useState(false);
  return (
    <>
      <SideNav
        collapsible={isRail ? { isCollapsed: true, hasButton: false } : false}
        footer={<ProfileItem />}
        style={{ flexShrink: 0, width: isRail ? "4.5rem" : "15.75rem" }}
      >
        <NavItems showProjects={() => setProjects(true)} />
      </SideNav>
      {hasProjects ? <AllProjectsDialog close={() => setProjects(false)} /> : null}
    </>
  );
}

/** The button in the header of a phone, and the drawer it opens. */
export function SchoolNavButton(): JSX.Element {
  const text = useText();
  const [isOpen, setOpen] = useState(false);
  const [hasProjects, setProjects] = useState(false);
  return (
    <>
      <IconButton
        label={text.homeNavTitle}
        icon={<Icon icon={Menu} size="md" />}
        variant="nav"
        size="lg"
        aria-expanded={isOpen}
        onClick={() => setOpen(true)}
      />
      <MobileNav isOpen={isOpen} onOpenChange={setOpen} side="start" label={text.homeNavTitle}>
        <VStack gap={3}>
          <NavItems
            showProjects={() => {
              setOpen(false);
              setProjects(true);
            }}
          />
          <ProfileItem />
        </VStack>
      </MobileNav>
      {hasProjects ? <AllProjectsDialog close={() => setProjects(false)} /> : null}
    </>
  );
}
