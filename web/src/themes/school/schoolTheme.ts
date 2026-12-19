// Redesigned Atlantic School theme ("Emerald & Obsidian Studio"):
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
    multiplier: 1.25,
  },
  motion: {
    tempo: 0.9,
    character: "crisp",
  },
  tokens: {
    // Crisp studio surfaces: cool alabaster in light mode, deep obsidian-slate in dark mode
    "--color-background-body": ["#f3f6f9", "#0b1018"],
    "--color-background-surface": [white, "#131b26"],
    "--color-background-card": [white, "#16202d"],
    "--color-background-popover": [white, "#192433"],
    "--color-background-muted": ["#e8eef4", "#1b2636"],

    // Text hierarchy
    "--color-text-primary": ["#0f172a", "#f1f5f9"],
    "--color-text-secondary": ["#475569", "#94a3b8"],
    "--color-text-disabled": ["#94a3b8", "#475569"],

    // Crisp structural borders
    "--color-border": ["#dbe3ec", "#243245"],
    "--color-border-emphasized": ["#c3d0de", "#364963"],
    "--color-border-control": ["#8fa1b5", "#516581"],

    // Emerald brand accent
    "--color-accent": [palette.emerald.light["45"], palette.emerald.dark["60"]],
    "--color-accent-muted": [palette.emerald.light["90"], palette.emerald.dark["20"]],
    "--color-text-accent": [palette.emerald.light["35"], palette.emerald.dark["75"]],
    "--color-icon-accent": [palette.emerald.light["40"], palette.emerald.dark["70"]],
    "--color-on-accent": [white, "#031d12"],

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
    "--color-syntax-background": ["#f8fafc", "#0d141f"],
    "--color-syntax-keyword": [palette.amethyst.light["40"], palette.amethyst.dark["75"]],
    "--color-syntax-function": [palette.diamond.light["40"], palette.diamond.dark["70"]],
    "--color-syntax-string": [palette.emerald.light["40"], palette.emerald.dark["70"]],
    "--color-syntax-number": [palette.gold.light["45"], palette.gold.dark["75"]],
    "--color-syntax-type": [palette.amethyst.light["35"], palette.amethyst.dark["80"]],
    "--color-syntax-comment": ["#64748b", "#7d8da3"],
  },
  components: {
    "top-nav": {
      base: {
        backgroundColor: "var(--color-background-surface)",
        minHeight: "4rem",
        paddingInline: "clamp(var(--spacing-2), 2vw, var(--spacing-6))",
        borderBottom: "1px solid var(--color-border)",
      },
    },
    toolbar: {
      base: {
        paddingInline: "clamp(var(--spacing-2), 2vw, var(--spacing-6))",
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
      "variant:studio": {
        height: "var(--spacing-10)",
        backgroundColor: "var(--color-background-surface)",
        border: "thin solid var(--color-border-emphasized)",
        color: "var(--color-text-primary)",
        fontSize: "clamp(0.875rem, 1.1vw, 1rem)",
        ":hover": { backgroundColor: "var(--color-background-muted)" },
      },
      "variant:run": {
        height: "var(--spacing-10)",
        fontSize: "1rem",
        paddingInline: "var(--spacing-4)",
        backgroundColor: "var(--color-success)",
        color: "var(--color-on-success)",
      },
      "variant:stop": {
        height: "var(--spacing-10)",
        fontSize: "1rem",
        paddingInline: "var(--spacing-4)",
        backgroundColor: "var(--color-background-surface)",
        border: "thin solid var(--color-error)",
        color: "var(--color-text-error)",
        ":hover": { backgroundColor: "var(--color-error-muted)" },
      },
      "variant:hint": {
        backgroundColor: "var(--color-warning-muted)",
        color: "var(--color-text-primary)",
        ":hover": {
          backgroundColor: "color-mix(in srgb, var(--color-warning) 25%, var(--color-warning-muted))",
        },
      },
      "variant:reference": {
        backgroundColor: "var(--color-background-purple)",
        color: "var(--color-text-purple)",
        ":hover": { backgroundColor: "var(--color-border-purple)" },
      },
      "variant:trial": {
        backgroundColor: "var(--color-accent)",
        color: "var(--color-on-accent)",
        height: "calc(var(--spacing-10) + var(--spacing-4))",
        paddingInline: "clamp(var(--spacing-3), 2vw, var(--spacing-8))",
        borderRadius: "var(--radius-container)",
        fontSize: "clamp(0.9rem, 1.3vw, 1.125rem)",
        fontWeight: "700",
        boxShadow: "0 var(--spacing-1) var(--color-text-green)",
        ":hover": { backgroundColor: "var(--color-text-accent)" },
        ":active": { transform: "translateY(var(--spacing-1))", boxShadow: "none" },
      },
      "variant:landingNav": {
        backgroundColor: "transparent",
        color: "var(--color-text-primary)",
        fontSize: "var(--font-size-lg)",
        ":hover": { color: "var(--color-text-accent)" },
      },
      "variant:landingLogin": {
        backgroundColor: "transparent",
        color: "var(--color-text-primary)",
        border: "0.1rem solid var(--color-border-emphasized)",
        height: "var(--spacing-10)",
        paddingInline: "var(--spacing-4)",
        fontSize: "var(--font-size-lg)",
        ":hover": { backgroundColor: "var(--color-background-muted)" },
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
