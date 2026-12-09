// Language selector: each language under its own name.
import { Selector } from "@astryxdesign/core/Selector";
import type { JSX } from "react";

import { LOCALE_NAMES, LOCALES } from "../core/shared/locale.ts";
import type { Locale } from "../core/shared/locale.ts";
import { useLocale } from "../shared/i18n.tsx";

export function LocaleSwitcher({ isLabelHidden = true }: { isLabelHidden?: boolean }): JSX.Element {
  const context = useLocale();
  const { locale, text } = context;
  return (
    <Selector
      label={text.language}
      isLabelHidden={isLabelHidden}
      value={locale}
      options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))}
      onChange={(v) => v && context.changeLocale(v as Locale)}
      size="sm"
    />
  );
}
