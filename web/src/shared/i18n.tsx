// Language of the page: the texts switch at once, without a reload, and the page keeps its work.
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import ptBR from "@astryxdesign/core/locales/pt-BR.generated.js";
import ruRU from "@astryxdesign/core/locales/ru-RU.generated.js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { JSX, ReactNode } from "react";

import { readLocale, saveLocale } from "../core/shared/locale.ts";
import type { Locale } from "../core/shared/locale.ts";
import { uiText } from "../core/shared/ui-text.ts";
import type { UiText } from "../core/shared/ui-text.ts";

const ASTRYX_LOCALE: Record<Locale, string> = { ru: "ru-RU", "pt-br": "pt-BR" };

const ASTRYX_MESSAGES = { "ru-RU": ruRU, "pt-BR": ptBR };

export interface LocaleContextValue {
  locale: Locale;
  /** uiText(locale). */
  text: UiText;
  /** Saves the language and switches every text at once; the page keeps its work. */
  changeLocale(next: Locale): void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  children,
  initial,
}: {
  children: ReactNode;
  /** readLocale() by default. */
  initial?: Locale;
}): JSX.Element {
  const [locale, setLocale] = useState<Locale>(() => initial ?? readLocale());

  const changeLocale = useCallback((next: Locale) => {
    saveLocale(next);
    setLocale(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo(() => ({ locale, text: uiText(locale), changeLocale }), [locale, changeLocale]);

  return (
    <LocaleContext.Provider value={value}>
      <InternationalizationProvider locale={ASTRYX_LOCALE[locale]} messages={ASTRYX_MESSAGES}>
        {children}
      </InternationalizationProvider>
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const value = useContext(LocaleContext);
  if (!value) {
    throw new Error("useLocale outside LocaleProvider");
  }
  return value;
}

export function useText(): UiText {
  return useLocale().text;
}
