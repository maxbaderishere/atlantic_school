// The profile section: the avatar and the names to sign in with, the language and the password.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { CubeIcon, LockClosedIcon, PencilSquareIcon, UserIcon } from "@heroicons/react/24/outline";
import type { JSX } from "react";

import { avatars } from "../../../components/avatars.ts";
import { useText } from "../../../shared/i18n.tsx";
import type { SettingsViewProps } from "./contract.ts";
import { PasswordView } from "./PasswordView.tsx";
import { RemoteBlock } from "./RemoteBlock.tsx";

export function SettingsView({
  profile,
  changeAvatar,
  locales,
  locale,
  chooseLocale,
  password,
}: SettingsViewProps): JSX.Element {
  const text = useText();
  return (
    <VStack gap={5}>
      <Card padding={4} elevation="low">
        <RemoteBlock data={profile}>
          {({ nick, username, avatar }) => {
            const picture = avatars[avatar] ?? avatars.student;
            return (
              <HStack align="center" gap={4} wrap="wrap">
                <img src={picture.src} alt={text[picture.label]} width={96} height={96} />
                <VStack gap={2} style={{ flex: "1 1 12rem", minWidth: 0 }}>
                  <HStack align="center" gap={1.5} wrap="wrap">
                    <Icon icon={CubeIcon} color="accent" size="sm" />
                    <Text color="secondary">{text.mcNick}</Text>
                    <Text weight="semibold">{nick}</Text>
                  </HStack>
                  <HStack align="center" gap={1.5} wrap="wrap">
                    <Icon icon={UserIcon} color="secondary" size="sm" />
                    <Text color="secondary">{text.username}</Text>
                    <Text weight="semibold" style={{ overflowWrap: "anywhere" }}>
                      {username}
                    </Text>
                  </HStack>
                </VStack>
                <Button
                  variant="studio"
                  size="lg"
                  label={text.avatarChange}
                  icon={<Icon icon={PencilSquareIcon} size="sm" />}
                  onClick={changeAvatar}
                />
              </HStack>
            );
          }}
        </RemoteBlock>
      </Card>
      <Card padding={4} elevation="low">
        <Selector
          label={text.language}
          value={locale}
          options={locales.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(value) => {
            const chosen = locales.find((item) => item.id === value);
            if (chosen) {
              chooseLocale(chosen.id);
            }
          }}
        />
      </Card>
      <Card padding={4} elevation="low">
        <VStack gap={4}>
          <HStack gap={3} align="center">
            <Icon icon={LockClosedIcon} size="lg" color="purple" />
            <Heading level={2}>{text.accountChangePassword}</Heading>
          </HStack>
          <PasswordView {...password} />
        </VStack>
      </Card>
    </VStack>
  );
}
