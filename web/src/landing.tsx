// Entry of the landing page (landing.html, served at /): apart from the app (main.tsx), same theme.
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/unbounded";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";

import { Theme } from "@astryxdesign/core/theme";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { defaultThemeSlug, themes } from "./astryx-themes.ts";
import { Landing } from "./features/landing/Landing.tsx";
import { ThemeModeProvider } from "./shared/theme-mode.tsx";

const root = document.getElementById("landing");
if (!root) {
  throw new Error("landing.html has no #landing");
}
createRoot(root).render(
  <StrictMode>
    <ThemeModeProvider initial="light">
      {(mode) => (
        <Theme theme={themes[defaultThemeSlug]} mode={mode}>
          <Landing />
        </Theme>
      )}
    </ThemeModeProvider>
  </StrictMode>,
);
