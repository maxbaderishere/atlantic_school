// The language on the dark bar of the header: its short name, with the full names in the menu.
import { DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@astryxdesign/core/DropdownMenu";
import type { JSX } from "react";

import { LOCALE_NAMES, LOCALES } from "../core/shared/locale.ts";
import type { Locale } from "../core/shared/locale.ts";
import { useLocale } from "../shared/i18n.tsx";

export function LocaleMenu(): JSX.Element {
  const context = useLocale();
  const { locale, text } = context;
  return (
    <DropdownMenu
      button={{
        label: `${text.language}: ${LOCALE_NAMES[locale]}`,
        children: locale.slice(0, 2).toUpperCase(),
        variant: "nav",
        size: "lg",
      }}
      alignment="end"
      menuWidth={180}
    >
      <DropdownMenuRadioGroup
        label={text.language}
        value={locale}
        onChange={(value) => context.changeLocale(value as Locale)}
      >
        {LOCALES.map((id) => (
          <DropdownMenuRadioItem key={id} value={id} label={LOCALE_NAMES[id]} />
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}
