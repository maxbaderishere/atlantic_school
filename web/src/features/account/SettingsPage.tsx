// The profile of the account: the avatar, the names to sign in with and the password.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { CubeIcon, LockClosedIcon, PencilSquareIcon, UserIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import type { JSX } from "react";

import { avatars } from "../../components/avatars.ts";
import { useText } from "../../shared/i18n.tsx";
import { AvatarPicker } from "../app/AvatarPicker.tsx";
import { ChangePasswordForm } from "../app/ChangePasswordForm.tsx";
import { useSession } from "../auth/session.tsx";
import { useAccount } from "./account-context.ts";
import { loadable } from "./loadable.ts";
import { RemoteBlock } from "./views/RemoteBlock.tsx";

export function SettingsPage(): JSX.Element {
  const text = useText();
  const { session, api, profile } = useAccount();
  const { updateAvatar } = useSession();
  const [choosing, setChoosing] = useState(false);
  const current =
    (profile.state.status === "ready" ? profile.state.data.avatar : null) ?? session.user.avatar ?? "student";
  const avatar = avatars[current] ?? avatars.student;

  return (
    <VStack gap={5}>
      <Card padding={4} elevation="low">
        <RemoteBlock data={loadable(profile)}>
          {(user) => (
            <HStack align="center" gap={4} wrap="wrap">
              <img src={avatar.src} alt={text[avatar.label]} width={96} height={96} />
              <VStack gap={2} style={{ flex: "1 1 12rem", minWidth: 0 }}>
                <HStack align="center" gap={1.5} wrap="wrap">
                  <Icon icon={CubeIcon} color="accent" size="sm" />
                  <Text color="secondary">{text.mcNick}</Text>
                  <Text weight="semibold">{user.mc_nick}</Text>
                </HStack>
                <HStack align="center" gap={1.5} wrap="wrap">
                  <Icon icon={UserIcon} color="secondary" size="sm" />
                  <Text color="secondary">{text.username}</Text>
                  <Text weight="semibold" style={{ overflowWrap: "anywhere" }}>
                    {user.username}
                  </Text>
                </HStack>
              </VStack>
              <Button
                variant="studio"
                size="lg"
                label={text.avatarChange}
                icon={<Icon icon={PencilSquareIcon} size="sm" />}
                onClick={() => setChoosing(true)}
              />
            </HStack>
          )}
        </RemoteBlock>
      </Card>
      <Card padding={4} elevation="low">
        <VStack gap={4}>
          <HStack gap={3} align="center">
            <Icon icon={LockClosedIcon} size="lg" color="purple" />
            <Heading level={2}>{text.accountChangePassword}</Heading>
          </HStack>
          <ChangePasswordForm changePassword={api.changePassword} />
        </VStack>
      </Card>
      {choosing && (
        <AvatarPicker
          current={current}
          close={() => setChoosing(false)}
          save={async (choice) => {
            const saved = await api.saveAvatar(choice);
            profile.update((user) => ({ ...user, avatar: saved }));
            updateAvatar(session, saved);
          }}
        />
      )}
    </VStack>
  );
}
