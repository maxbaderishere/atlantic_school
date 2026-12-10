// The school's theme: neutral with Inter, which has Cyrillic for the Russian interface
// (Figtree of the neutral theme has Latin only). The font files come from
// @fontsource-variable/inter, imported in main.tsx and served by our build (COEP: no CDN).
//
// Button variants of the IDE: `run` (Start) is green and `stop` (Stop) is red, solid, so a child
// tells them apart at a glance. Neutral's own `destructive` is a muted red that reads as a hint.
//
// Card variant `loading`: the card over the IDE while Python loads (IdeLoading). Dark in both
// colour modes and see-through: 65% transparent, so the editor shows faintly behind it.
import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

const FALLBACKS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const schoolTheme = defineTheme({
  name: "school",
  extends: neutralTheme,
  typography: {
    body: { family: "Inter Variable", fallbacks: FALLBACKS },
    heading: { family: "Inter Variable", fallbacks: FALLBACKS },
  },
  components: {
    card: {
      "variant:loading": {
        backgroundColor: "color-mix(in srgb, black 35%, transparent)",
        borderColor: "transparent",
      },
    },
    button: {
      "variant:run": {
        backgroundColor: "var(--color-success)",
        color: "var(--color-on-success)",
      },
      "variant:stop": {
        backgroundColor: "var(--color-error)",
        color: "var(--color-on-error)",
      },
    },
  },
});
