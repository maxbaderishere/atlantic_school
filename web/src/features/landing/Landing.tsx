// The landing page with its language: what src/landing.tsx mounts.
import type { JSX } from "react";

import { LocaleProvider } from "../../shared/i18n.tsx";
import { LandingPage } from "./LandingPage.tsx";
import { WHATSAPP } from "./contacts.ts";

export function Landing({ whatsapp = WHATSAPP }: { whatsapp?: string }): JSX.Element {
  return (
    <LocaleProvider>
      <LandingPage whatsapp={whatsapp} />
    </LocaleProvider>
  );
}
