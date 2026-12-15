// Account menu: student avatar, Minecraft nick & login, language switcher, color mode switcher, and sign out.
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { Avatar } from "@astryxdesign/core/Avatar";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { ArrowRightStartOnRectangleIcon, CubeIcon } from "@heroicons/react/24/outline";
import { Icon } from "@astryxdesign/core/Icon";
import type { JSX } from "react";

import type { components } from "../api/schema.ts";
import { LOCALE_NAMES, LOCALES } from "../core/shared/locale.ts";
import type { Locale } from "../core/shared/locale.ts";
import { useLocale } from "../shared/i18n.tsx";
import { useThemeMode } from "../shared/theme-mode.tsx";
import type { ThemeMode } from "../shared/theme-mode.tsx";

type UserInfo = components["schemas"]["UserInfo"];

/** Fits every row: the default 300px cuts off "Sign out". */
const MENU_MAX_HEIGHT = 480;

export function AccountMenu({ user, onSignOut }: { user: UserInfo; onSignOut: () => void }): JSX.Element {
  const context = useLocale();
  const { locale, text } = context;
  const { resolvedMode, setMode } = useThemeMode();

  return (
    <DropdownMenu
      button={{ label: user.mc_nick, variant: "secondary", size: "sm" }}
      alignment="end"
      menuWidth={260}
      menuMaxHeight={MENU_MAX_HEIGHT}
      header={
        <HStack gap={3} align="center" padding={2}>
          <Avatar name={user.mc_nick} size="md" shape="rounded" tooltip={false} />
          <VStack gap={1}>
            <Text weight="semibold" maxLines={1}>
              {user.username}
            </Text>
            <Token label={user.mc_nick} size="sm" color="green" icon={<Icon icon={CubeIcon} size="xsm" />} />
          </VStack>
        </HStack>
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
      {/* Until the student picks one, the theme follows the system: the one on the screen is marked. */}
      <DropdownMenuRadioGroup
        label={text.themeMode}
        value={resolvedMode}
        onChange={(v) => setMode(v as ThemeMode)}
      >
        <DropdownMenuRadioItem value="light" label={text.themeLight} />
        <DropdownMenuRadioItem value="dark" label={text.themeDark} />
      </DropdownMenuRadioGroup>
      <DropdownMenuDivider />
      <DropdownMenuItem
        label={text.logout}
        icon={<Icon icon={ArrowRightStartOnRectangleIcon} size="sm" />}
        onClick={onSignOut}
      />
    </DropdownMenu>
  );
}
