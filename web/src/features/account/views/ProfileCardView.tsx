// Who it is: the avatar with all the others to choose from, the name, the role and the nick.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import type { JSX } from "react";

import { avatars } from "../../../components/avatars.ts";
import { Note, Sheet } from "../../../components/Sheet.tsx";
import { useText } from "../../../shared/i18n.tsx";
import type { ProfileCardViewProps } from "./contract.ts";
import { ProfileRow, useIsPhone } from "./ProfileRow.tsx";

export function ProfileCardView({
  name,
  role,
  nick,
  choices,
  avatar,
  chooseAvatar,
  hasFailed,
}: ProfileCardViewProps): JSX.Element {
  const text = useText();
  const isPhone = useIsPhone();
  const roles = { student: text.roleStudent, teacher: text.roleTeacher, admin: text.roleAdmin };
  const picture = avatars[avatar] ?? avatars.student;

  return (
    <Sheet>
      <VStack gap={5}>
        <HStack justify="between" align="center" gap={6} wrap="wrap">
          <HStack align="center" gap={5} style={{ flex: "1 1 16rem", minWidth: 0 }}>
            <HStack
              align="center"
              justify="center"
              style={{
                flexShrink: 0,
                width: isPhone ? "5.5rem" : "8rem",
                aspectRatio: "1",
                borderRadius: "1.75rem",
                backgroundColor: "var(--color-accent-muted)",
              }}
            >
              <img
                src={picture.src}
                alt={text[picture.label]}
                style={{ width: "82%", aspectRatio: "1", objectFit: "contain" }}
              />
            </HStack>
            <VStack gap={1} style={{ minWidth: 0 }}>
              <Heading
                level={2}
                style={{
                  fontSize: isPhone ? "1.4rem" : "1.7rem",
                  lineHeight: 1.2,
                  fontWeight: 680,
                  letterSpacing: "-0.035em",
                  overflowWrap: "anywhere",
                }}
              >
                {name}
              </Heading>
              <Note>{roles[role]}</Note>
            </VStack>
          </HStack>
          <Grid
            columns={5}
            gap={2}
            role="group"
            aria-label={text.avatarChoice}
            style={{ width: isPhone ? "100%" : "22rem" }}
          >
            {choices.map((id) => {
              const isChosen = id === avatar;
              return (
                <Button
                  key={id}
                  label={text[avatars[id].label]}
                  aria-label={text[avatars[id].label]}
                  aria-pressed={isChosen}
                  variant="ghost"
                  onClick={() => chooseAvatar(id)}
                  style={{
                    width: "100%",
                    height: "auto",
                    aspectRatio: "1",
                    minWidth: 0,
                    padding: "var(--spacing-1)",
                    backgroundColor: isChosen ? "var(--color-accent-muted)" : "var(--color-background-muted)",
                    border: `0.125rem solid ${isChosen ? "var(--color-accent)" : "transparent"}`,
                    borderRadius: "1rem",
                  }}
                >
                  <img
                    src={avatars[id].src}
                    alt=""
                    style={{ width: "100%", aspectRatio: "1", objectFit: "contain" }}
                  />
                </Button>
              );
            })}
          </Grid>
        </HStack>
        {hasFailed ? <Banner role="alert" status="error" title={text.avatarFailed} /> : null}
        <Divider />
        <ProfileRow label={text.mcNick}>
          <Text weight="semibold" style={{ fontSize: "1rem" }}>
            {nick}
          </Text>
        </ProfileRow>
      </VStack>
    </Sheet>
  );
}
