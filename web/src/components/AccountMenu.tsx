// Account menu: an avatar with the login and, under it, the Minecraft nick; the language and log out.
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Stack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import type { JSX } from "react";

import type { components } from "../api/schema.ts";
import { LOCALE_NAMES, LOCALES } from "../core/shared/locale.ts";
import type { Locale } from "../core/shared/locale.ts";
import { useLocale } from "../shared/i18n.tsx";

type UserInfo = components["schemas"]["UserInfo"];

export function AccountMenu({ user, onSignOut }: { user: UserInfo; onSignOut: () => void }): JSX.Element {
  const context = useLocale();
  const { locale, text } = context;
  return (
    <DropdownMenu
      button={{ label: user.mc_nick, variant: "ghost" }}
      alignment="end"
      menuWidth={240}
      header={
        <Stack direction="horizontal" gap={3} vAlign="center" padding={2}>
          <Avatar name={user.mc_nick} size="md" tooltip={false} />
          <Stack direction="vertical" gap={0.5}>
            <Text weight="semibold" maxLines={1}>
              {user.username}
            </Text>
            <Text type="supporting" maxLines={1}>
              {user.mc_nick}
            </Text>
          </Stack>
        </Stack>
      }
    >
      <DropdownMenuRadioGroup
        label={text.language}
        value={locale}
        onChange={(v) => context.changeLocale(v as Locale)}
      >
        {LOCALES.map((l) => (
          <DropdownMenuRadioItem key={l} value={l} label={LOCALE_NAMES[l]} />
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuDivider />
      <DropdownMenuItem label={text.logout} onClick={onSignOut} />
    </DropdownMenu>
  );
}
