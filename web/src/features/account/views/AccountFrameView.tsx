// The frame of the account: the title, who is signed in and the sections, with the open one below.
import { Heading, Text } from "@astryxdesign/core/Text";
import { HStack, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import type { JSX } from "react";

import { avatars } from "../../../components/avatars.ts";
import { useText } from "../../../shared/i18n.tsx";
import coast from "./coast.webp";
import type { AccountFrameViewProps } from "./contract.ts";
import { RemoteBlock } from "./RemoteBlock.tsx";

export function AccountFrameView({
  person,
  sections,
  current,
  children,
}: AccountFrameViewProps): JSX.Element {
  const text = useText();
  const compact = useMediaQuery("(max-width: 46rem)");
  const roles: Record<string, string> = {
    student: text.roleStudent,
    teacher: text.roleTeacher,
    admin: text.roleAdmin,
  };

  return (
    <LayoutContent role="main" padding={0}>
      <VStack align="center" paddingInline={compact ? 3 : 6} paddingBlock={6}>
        <VStack gap={5} width="100%" maxWidth="69rem">
          <Heading
            level={1}
            style={{
              fontSize: "clamp(1.75rem,3.1vw,2.5rem)",
              lineHeight: 1.15,
              fontWeight: 810,
              letterSpacing: "-0.045em",
            }}
          >
            {text.accountTitle}
          </Heading>
          <VStack
            style={{
              overflow: "hidden",
              borderRadius: "var(--radius-chat)",
              backgroundColor: "var(--color-background-surface)",
              boxShadow: "var(--shadow-low)",
            }}
          >
            <HStack
              aria-hidden="true"
              style={{
                height: "clamp(8rem,18vh,13rem)",
                backgroundImage: `url(${coast})`,
                backgroundSize: "cover",
                backgroundPosition: "75% 55%",
              }}
            />
            <RemoteBlock data={person}>
              {({ name, role, avatar }) => (
                <HStack align="center" gap={compact ? 3 : 6} padding={compact ? 4 : 6} wrap="wrap">
                  <HStack
                    align="center"
                    justify="center"
                    style={{
                      position: "relative",
                      marginTop: compact ? "-3rem" : "-4.5rem",
                      backgroundColor: "var(--color-background-blue)",
                      border: "0.35rem solid var(--color-background-surface)",
                      width: compact ? "5rem" : "8.5rem",
                      aspectRatio: "1",
                      borderRadius: "var(--radius-full)",
                      boxShadow: "var(--shadow-low)",
                    }}
                  >
                    {/* Decoration here: the profile section names the avatar */}
                    <img
                      src={(avatars[avatar] ?? avatars.student).src}
                      alt=""
                      style={{ width: "84%", aspectRatio: "1", objectFit: "contain" }}
                    />
                  </HStack>
                  <HStack align="center" gap={3} wrap="wrap" style={{ flex: "1 1 12rem", minWidth: 0 }}>
                    <Heading
                      level={2}
                      style={{
                        fontSize: "clamp(1.3rem,2.3vw,1.85rem)",
                        fontWeight: 750,
                        letterSpacing: "-0.035em",
                        lineHeight: 1.2,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {name}
                    </Heading>
                    <HStack
                      paddingInline={3}
                      paddingBlock={1}
                      style={{
                        borderRadius: "var(--radius-full)",
                        backgroundColor: "var(--color-background-green)",
                      }}
                    >
                      <Text weight="semibold" type="supporting" color="accent">
                        {roles[role]}
                      </Text>
                    </HStack>
                  </HStack>
                </HStack>
              )}
            </RemoteBlock>
          </VStack>
          {/* The link of a tab opens its section by itself: navigating here too would make two entries of
          history, and would move this page on a click that opens a new tab */}
          <TabList aria-label={text.accountTitle} value={current} onChange={() => {}}>
            {sections.map((section) => (
              <Tab key={section.id} value={section.id} label={section.label} href={section.href} />
            ))}
          </TabList>
          {children}
        </VStack>
      </VStack>
    </LayoutContent>
  );
}
