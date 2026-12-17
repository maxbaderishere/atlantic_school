// The landing page with its language: what src/landing.tsx mounts.
import { useState } from "react";
import type { JSX } from "react";

import { LocaleProvider } from "../../shared/i18n.tsx";
import { LandingPage } from "./LandingPage.tsx";
import { landingLocale } from "./landing-locale.ts";

export function Landing(): JSX.Element {
  const [locale] = useState(landingLocale);
  return (
    <LocaleProvider initial={locale}>
      <LandingPage />
    </LocaleProvider>
  );
}
