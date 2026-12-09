// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { defaultThemeSlug, themes } from "../../src/astryx-themes.ts";

describe("school theme", () => {
  it("the app's default theme is the school's", () => {
    expect(defaultThemeSlug).toBe("school");
    expect(defaultThemeSlug).not.toBe("neutral");
    expect(themes).toHaveProperty("school");
  });

  it("the school's theme sets Inter for body and heading", () => {
    const css = readFileSync(
      fileURLToPath(new URL("../../src/themes/school/school.css", import.meta.url)),
      "utf8",
    );
    expect(css).toMatch(/--font-family-body:[^;]*Inter Variable/);
    expect(css).toMatch(/--font-family-heading:[^;]*Inter Variable/);
  });
});
