// Atlantic School theme, the sea palette of the 2026-12-23 redesign (docs/design.md):
// - One brand accent (sea teal) on calm navy-tinted surfaces; green stays for "run" and "done" only.
// - Uses an OKLCH tonal palette generated in ./school.palette.ts (emerald, diamond, amethyst, gold, redstone).
// - Keeps Inter Variable for UI copy (full Cyrillic + Portuguese Latin support) and JetBrains Mono Variable for code.
// - Defines cohesive light & dark surfaces, vibrant semantic accents, and studio-styled Astryx components.
import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

import { palette, white } from "./school.palette.ts";

const FALLBACKS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const CODE_FALLBACKS = 'ui-monospace, "SF Mono", Monaco, Consolas, "Liberation Mono", monospace';

export const schoolTheme = defineTheme({
  name: "school",
  extends: neutralTheme,
  typography: {
    body: { family: "Inter Variable", fallbacks: FALLBACKS },
    heading: { family: "Inter Variable", fallbacks: FALLBACKS },
    code: { family: "JetBrains Mono Variable", fallbacks: CODE_FALLBACKS },
  },
  radius: {
    base: 4,
    multiplier: 1.5,
  },
  motion: {
    tempo: 0.9,
    character: "crisp",
  },
  tokens: {
    // Surfaces: white sheets on a cool page in light mode, deep navy in dark mode
    "--color-background-body": ["#f2f5f7", "#0e1b2a"],
    "--color-background-surface": ["#ffffff", "#142234"],
    "--color-background-card": ["#ffffff", "#142234"],
    "--color-background-popover": ["#ffffff", "#1a2b40"],
    "--color-background-muted": ["#ecf1f5", "#1d2f43"],

    // Text hierarchy
    "--color-text-primary": ["#11253d", "#edf5fc"],
    "--color-text-secondary": ["#546476", "#adbdca"],
    "--color-text-disabled": ["#8b9aa9", "#647a90"],

    // Crisp structural borders
    "--color-border": ["#dce5ec", "#304256"],
    "--color-border-emphasized": ["#c3d0db", "#41566d"],
    "--color-border-control": ["#8094a6", "#647f98"],

    // Sea teal, the one brand accent
    "--color-accent": ["#00766d", "#65dfd0"],
    "--color-accent-muted": ["#e1f4f1", "#1b423f"],
    "--color-text-accent": ["#00665f", "#65dfd0"],
    "--color-icon-accent": ["#00766d", "#65dfd0"],
    "--color-on-accent": ["#ffffff", "#102639"],

    // Semantic statuses (Emerald, Diamond, Gold, Redstone)
    "--color-success": [palette.emerald.light["45"], palette.emerald.dark["55"]],
    "--color-on-success": [white, "#031d12"],
    "--color-success-muted": [palette.emerald.light["90"], palette.emerald.dark["20"]],
    "--color-text-success": [palette.emerald.light["35"], palette.emerald.dark["75"]],

    "--color-info": [palette.diamond.light["45"], palette.diamond.dark["65"]],
    "--color-on-info": [white, "#021826"],
    "--color-info-muted": [palette.diamond.light["90"], palette.diamond.dark["20"]],
    "--color-text-info": [palette.diamond.light["35"], palette.diamond.dark["75"]],

    "--color-warning": [palette.gold.light["60"], palette.gold.dark["65"]],
    "--color-on-warning": ["#1f1300", "#1f1300"],
    "--color-warning-muted": [palette.gold.light["90"], palette.gold.dark["20"]],
    "--color-text-warning": [palette.gold.light["35"], palette.gold.dark["80"]],

    "--color-error": [palette.redstone.light["45"], palette.redstone.dark["55"]],
    "--color-on-error": [white, white],
    "--color-error-muted": [palette.redstone.light["90"], palette.redstone.dark["20"]],
    "--color-text-error": [palette.redstone.light["35"], palette.redstone.dark["75"]],

    // Tinted palette surfaces for Cards & Badges
    "--color-background-green": [palette.emerald.light["95"], palette.emerald.dark["15"]],
    "--color-border-green": [palette.emerald.light["75"], palette.emerald.dark["35"]],
    "--color-icon-green": [palette.emerald.light["40"], palette.emerald.dark["70"]],
    "--color-text-green": [palette.emerald.light["30"], palette.emerald.dark["80"]],

    "--color-background-blue": [palette.diamond.light["90"], palette.diamond.dark["15"]],
    "--color-border-blue": [palette.diamond.light["75"], palette.diamond.dark["35"]],
    "--color-icon-blue": [palette.diamond.light["40"], palette.diamond.dark["70"]],
    "--color-text-blue": [palette.diamond.light["30"], palette.diamond.dark["80"]],

    "--color-background-purple": [palette.amethyst.light["90"], palette.amethyst.dark["15"]],
    "--color-border-purple": [palette.amethyst.light["75"], palette.amethyst.dark["35"]],
    "--color-icon-purple": [palette.amethyst.light["40"], palette.amethyst.dark["75"]],
    "--color-text-purple": [palette.amethyst.light["30"], palette.amethyst.dark["85"]],

    "--color-background-cyan": [palette.diamond.light["90"], palette.diamond.dark["20"]],
    "--color-border-cyan": [palette.diamond.light["70"], palette.diamond.dark["40"]],
    "--color-icon-cyan": [palette.diamond.light["35"], palette.diamond.dark["75"]],
    "--color-text-cyan": [palette.diamond.light["25"], palette.diamond.dark["85"]],

    // CodeBlock syntax palette
    "--color-syntax-background": ["#f7f9fb", "#111d2d"],
    "--color-syntax-keyword": [palette.amethyst.light["40"], palette.amethyst.dark["75"]],
    "--color-syntax-function": [palette.diamond.light["40"], palette.diamond.dark["70"]],
    "--color-syntax-string": [palette.emerald.light["40"], palette.emerald.dark["70"]],
    "--color-syntax-number": [palette.gold.light["45"], palette.gold.dark["75"]],
    "--color-syntax-type": [palette.amethyst.light["35"], palette.amethyst.dark["80"]],
    "--color-syntax-comment": ["#64748b", "#7d8da3"],
  },
  localTokens: {
    // The main header is a dark bar in both modes, so what stands on it has colours of its own
    "--school-bar": ["#213b53", "#0a1523"],
    "--school-bar-sheen": ["#34586a", "#1c3346"],
    "--school-bar-line": ["#4d6478", "#2d4157"],
    "--school-bar-text": ["#ffffff", "#edf5fc"],
    "--school-bar-accent": ["#7be6d6", "#7be6d6"],
    "--school-bar-hover": ["#ffffff1f", "#ffffff1a"],
    // The wave of light behind the header
    "--school-wave": ["#cfeeef", "#16293a"],
    // The water that swells behind the header of the student's home page
    "--school-swell-light": ["#e3fffb6b", "#e3fffb21"],
    "--school-swell-mid": ["#9ae6df6b", "#9ae6df21"],
    "--school-swell-deep": ["#80cadc6b", "#80cadc21"],
    // Large sheets of the home page: rounder than a card of a form
    "--school-radius-sheet": "1.45rem",
    // Headings of the landing page, sign-in and the home page: wide letters, like stacked blocks
    "--school-font-display": `"Unbounded Variable", "Inter Variable", ${FALLBACKS}`,
    // The sea with the islands (components/island): dark in both modes, at night the lamps are lit
    "--school-sea": ["#0f6276", "#0a2436"],
    "--school-shallow-1": ["#58b5b8", "#1d5866"],
    "--school-shallow-2": ["#1f7f8f", "#113b4e"],
    "--school-on-sea": ["#ffffff", "#edf5fc"],
    "--school-on-sea-soft": ["#d9eff1", "#adc6d3"],
    "--school-sea-hover": ["#ffffff24", "#ffffff1f"],
    "--school-voxel-shade": ["#0d2b45", "#04101d"],
    "--school-voxel-grass": ["#8fc25b", "#3f7354"],
    "--school-voxel-dirt": ["#a5754f", "#5a4744"],
    "--school-voxel-sand": ["#f1dba4", "#8a8577"],
    "--school-voxel-stone": ["#a9b6bf", "#566878"],
    "--school-voxel-planks": ["#dba866", "#8a6a4e"],
    "--school-voxel-log": ["#7d5638", "#4a3a36"],
    "--school-voxel-leaves": ["#4f9a56", "#285846"],
    "--school-voxel-glass": ["#bfeaf2", "#ffd98a"],
    "--school-voxel-lamp": ["#ffd257", "#ffe08a"],
    "--school-voxel-white": ["#fbf6ea", "#93a5b5"],
    "--school-voxel-red": ["#dd5a48", "#94424a"],
    "--school-voxel-blue": ["#4a8fe0", "#3464a8"],
    "--school-voxel-yellow": ["#f6bf3a", "#b98b34"],
    "--school-voxel-green": ["#3fae74", "#2b7a5c"],
    "--school-voxel-purple": ["#9a72dd", "#7a5bc0"],
    "--school-voxel-pink": ["#f0a3a8", "#a16b7c"],
    "--school-voxel-dark": ["#33465a", "#17283a"],
    "--school-run": ["#087e58", "#08815a"],
    "--school-run-hover": ["#056848", "#0a6f4f"],
  },
  components: {
    "top-nav": {
      base: {
        backgroundColor: "var(--school-bar)",
        backgroundImage: "linear-gradient(115deg, var(--school-bar-sheen), transparent 45%)",
        color: "var(--school-bar-text)",
        minHeight: "4rem",
        paddingInline: "clamp(var(--spacing-2), 1.4vw, var(--spacing-5))",
        borderRadius: "var(--radius-container)",
      },
    },
    "top-nav-item": {
      base: {
        color: "var(--school-bar-text)",
        ":hover": { backgroundColor: "var(--school-bar-hover)" },
      },
    },
    // The side menu of the home page: a sheet of its own on the page
    "side-nav": {
      base: {
        backgroundColor: "color-mix(in srgb, var(--color-background-surface) 80%, transparent)",
        borderRadius: "var(--school-radius-sheet)",
        paddingBlock: "var(--spacing-2)",
        paddingInline: "var(--spacing-1)",
      },
    },
    "side-nav-item": {
      base: {
        minHeight: "3.05rem",
        // Also the width of an item that is an icon alone
        minWidth: "3rem",
        gap: "var(--spacing-3)",
        paddingInline: "var(--spacing-4)",
        fontSize: "1rem",
        fontWeight: "500",
      },
      selected: {
        backgroundColor: "var(--color-background-muted)",
        fontWeight: "650",
      },
    },
    toolbar: {
      base: {
        paddingInline: "var(--spacing-1)",
      },
    },
    card: {
      base: {
        borderRadius: "var(--radius-container)",
      },
      "variant:loading": {
        backgroundColor: "color-mix(in srgb, #080d14 82%, transparent)",
        borderColor: "color-mix(in srgb, #ffffff 12%, transparent)",
        backdropFilter: "blur(14px)",
      },
    },
    "clickable-card": {
      base: {
        borderRadius: "var(--radius-container)",
        transition:
          "transform var(--duration-fast) var(--ease-standard), box-shadow var(--duration-fast) var(--ease-standard), border-color var(--duration-fast) var(--ease-standard)",
        ":hover": {
          transform: "translateY(-2px)",
          boxShadow: "var(--shadow-med)",
          borderColor: "var(--color-accent)",
        },
      },
    },
    button: {
      base: {
        fontWeight: "600",
      },
      // On the dark bar of the main header
      "variant:nav": {
        backgroundColor: "transparent",
        color: "var(--school-bar-text)",
        fontSize: "1rem",
        ":hover": { backgroundColor: "var(--school-bar-hover)" },
      },
      // Quiet controls of the editor's command bar
      "variant:studio": {
        height: "var(--spacing-10)",
        backgroundColor: "transparent",
        color: "var(--color-text-primary)",
        ":hover": { backgroundColor: "var(--color-background-muted)" },
      },
      // A quiet control whose panel is open
      "variant:studioOn": {
        height: "var(--spacing-10)",
        backgroundColor: "var(--color-accent-muted)",
        color: "var(--color-text-accent)",
      },
      "variant:run": {
        height: "var(--spacing-10)",
        paddingInline: "var(--spacing-5)",
        backgroundColor: "var(--school-run)",
        color: "var(--color-on-dark)",
        ":hover": { backgroundColor: "var(--school-run-hover)" },
      },
      "variant:stop": {
        height: "var(--spacing-10)",
        paddingInline: "var(--spacing-3)",
        backgroundColor: "transparent",
        color: "var(--color-text-error)",
        ":hover": { backgroundColor: "var(--color-error-muted)" },
      },
      "variant:hint": {
        backgroundColor: "var(--color-background-muted)",
        color: "var(--color-text-primary)",
        ":hover": { backgroundColor: "var(--color-accent-muted)" },
      },
      "variant:reference": {
        backgroundColor: "var(--color-background-purple)",
        color: "var(--color-text-purple)",
        ":hover": { backgroundColor: "var(--color-border-purple)" },
      },
      // The buttons of the landing page stand on the sea
      "variant:trial": {
        backgroundColor: "var(--school-on-sea)",
        color: "var(--color-text-primary)",
        height: "var(--spacing-12)",
        paddingInline: "var(--spacing-6)",
        fontSize: "var(--font-size-lg)",
        fontWeight: "700",
        ":hover": { backgroundColor: "var(--school-on-sea-soft)" },
      },
      "variant:landingNav": {
        backgroundColor: "transparent",
        color: "var(--school-on-sea)",
        fontSize: "1rem",
        ":hover": { backgroundColor: "var(--school-sea-hover)" },
      },
      "variant:landingLogin": {
        backgroundColor: "transparent",
        color: "var(--school-on-sea)",
        border: "0.1rem solid var(--school-on-sea-soft)",
        height: "var(--spacing-10)",
        paddingInline: "var(--spacing-4)",
        fontSize: "1rem",
        ":hover": { backgroundColor: "var(--school-sea-hover)" },
      },
    },
    dialog: {
      base: {
        borderRadius: "var(--radius-container)",
        boxShadow: "var(--shadow-high)",
      },
    },
  },
});
