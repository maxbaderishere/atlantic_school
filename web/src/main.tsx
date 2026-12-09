// Entry of the React front end: mounts the app into #root inside the Astryx theme.
import "@fontsource-variable/inter";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";

import { Theme } from "@astryxdesign/core/theme";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App.tsx";
import { defaultThemeSlug, themes } from "./astryx-themes.ts";

const root = document.getElementById("root");
if (!root) {
  throw new Error("index.html has no #root");
}
createRoot(root).render(
  <StrictMode>
    <Theme theme={themes[defaultThemeSlug]}>
      <App />
    </Theme>
  </StrictMode>,
);
