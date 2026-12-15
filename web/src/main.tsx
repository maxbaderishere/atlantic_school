// Entry of the React front end: mounts the app into #root inside the redesigned Astryx school theme.
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";

import { Theme } from "@astryxdesign/core/theme";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App.tsx";
import { defaultThemeSlug, themes } from "./astryx-themes.ts";
import { ThemeModeProvider } from "./shared/theme-mode.tsx";

const root = document.getElementById("root");
if (!root) {
  throw new Error("index.html has no #root");
}
createRoot(root).render(
  <StrictMode>
    <ThemeModeProvider>
      {(mode) => (
        <Theme theme={themes[defaultThemeSlug]} mode={mode}>
          <App />
        </Theme>
      )}
    </ThemeModeProvider>
  </StrictMode>,
);
