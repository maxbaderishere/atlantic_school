// Account menu: identity, profile, language switcher, and sign out.
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { ArrowRightStartOnRectangleIcon, CubeIcon, UserCircleIcon } from "@heroicons/react/24/outline";
import { Icon } from "@astryxdesign/core/Icon";
import type { JSX } from "react";

import type { components } from "../api/schema.ts";
import { LOCALE_NAMES, LOCALES } from "../core/shared/locale.ts";
import type { Locale } from "../core/shared/locale.ts";
import { useLocale } from "../shared/i18n.tsx";
import { avatars } from "./avatars.ts";

type UserInfo = components["schemas"]["UserInfo"];

/** Fits every row: the default 300px cuts off "Sign out". */
const MENU_MAX_HEIGHT = 480;

export function AccountMenu({ user, onSignOut }: { user: UserInfo; onSignOut: () => void }): JSX.Element {
  const avatar = avatars[user.avatar ?? "student"] ?? avatars.student;
  const compact = useMediaQuery("(max-width: 30rem)");
  const context = useLocale();
  const { locale, text } = context;

  return (
    <DropdownMenu
      button={{
        label: user.mc_nick,
        isIconOnly: compact,
        variant: "nav",
        size: "lg",
        icon: (
          <img
            src={avatar.src}
            width={36}
            height={36}
            style={{ transform: "scale(1.8)", marginInlineEnd: compact ? 0 : "var(--spacing-2)" }}
            alt=""
          />
        ),
      }}
      alignment="end"
      menuWidth={260}
      menuMaxHeight={MENU_MAX_HEIGHT}
      header={
        <HStack gap={3} align="center" padding={2}>
          <img src={avatar.src} width={44} height={44} alt={user.mc_nick} />
          <VStack gap={1}>
            <Text weight="semibold" maxLines={1}>
              {user.username}
            </Text>
            <Token label={user.mc_nick} size="sm" color="green" icon={<Icon icon={CubeIcon} size="xsm" />} />
          </VStack>
        </HStack>
      }
    >
      <DropdownMenuItem
        label={text.accountProfile}
        icon={<Icon icon={UserCircleIcon} size="sm" />}
        href="/account/profile"
      />
      <DropdownMenuDivider />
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
      <DropdownMenuItem
        label={text.logout}
        icon={<Icon icon={ArrowRightStartOnRectangleIcon} size="sm" />}
        onClick={onSignOut}
      />
    </DropdownMenu>
  );
}
