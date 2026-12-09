// Account menu: login and nick, the language and log out.
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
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
      header={<Text type="supporting">{`${user.username} · ${user.mc_nick}`}</Text>}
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
