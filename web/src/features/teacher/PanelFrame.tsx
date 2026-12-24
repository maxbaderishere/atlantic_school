// The frame of the teacher panel: the title and the tabs (Schedule, Groups; People, Gallery and Payments for admins),
// with the screen of the current tab below. The server enforces rights; the tabs only hide.
import { Heading } from "@astryxdesign/core/Text";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { VStack } from "@astryxdesign/core/VStack";
import { useEffect } from "react";
import type { JSX, ReactNode } from "react";
import { useLocation } from "react-router";

import { useText } from "../../shared/i18n.tsx";
import { ADMIN_ROLES, hasRole, useSession } from "../auth/session.tsx";

const SCHEDULE = "/teacher";
const GROUPS = "/teacher/groups";
const PEOPLE = "/teacher/people";
const GALLERY = "/teacher/gallery";
const PAYMENTS = "/teacher/payments";

/** The tab of an address: the longest tab path the address starts with. */
function tabOf(pathname: string): string {
  const path = pathname.replace(/\/+$/, "");
  return (
    [PEOPLE, GROUPS, GALLERY, PAYMENTS].find((tab) => path === tab || path.startsWith(`${tab}/`)) ?? SCHEDULE
  );
}

export function PanelFrame({ children }: { children: ReactNode }): JSX.Element {
  const text = useText();
  const { state } = useSession();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = text.titleTeacher;
  }, [text]);

  return (
    <Layout
      height="fill"
      padding={0}
      header={
        <LayoutHeader hasDivider padding={4}>
          <VStack gap={3}>
            <Heading level={1}>{text.teacherPanel}</Heading>
            {/* The link of a tab navigates by itself: see views/AccountFrameView.tsx */}
            <TabList aria-label={text.teacherPanel} value={tabOf(pathname)} onChange={() => {}} size="sm">
              <Tab value={SCHEDULE} label={text.tabSchedule} href={SCHEDULE} />
              <Tab value={GROUPS} label={text.tabGroups} href={GROUPS} />
              {hasRole(state, ADMIN_ROLES) ? (
                <Tab value={PEOPLE} label={text.tabPeople} href={PEOPLE} />
              ) : null}
              {hasRole(state, ADMIN_ROLES) ? (
                <Tab value={GALLERY} label={text.tabGallery} href={GALLERY} />
              ) : null}
              {hasRole(state, ADMIN_ROLES) ? (
                <Tab value={PAYMENTS} label={text.tabPayments} href={PAYMENTS} />
              ) : null}
            </TabList>
          </VStack>
        </LayoutHeader>
      }
      content={<LayoutContent padding={4}>{children}</LayoutContent>}
    />
  );
}
