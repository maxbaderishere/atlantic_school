import { Theme } from "@astryxdesign/core/theme";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { themes, defaultThemeSlug } from "../../src/astryx-themes.ts";
import { Console } from "../../src/components/Console.tsx";
import { createConsoleLog } from "../../src/components/console-log.ts";

describe("Console", () => {
  it("shows the entries as text", () => {
    const frames: (() => void)[] = [];
    const log = createConsoleLog((cb) => frames.push(cb));
    render(
      <Theme theme={themes[defaultThemeSlug]}>
        <Console log={log} label="Консоль" isOpen onToggle={() => {}} />
      </Theme>,
    );
    log.write("<b>x</b>");
    act(() => frames[0]?.());
    const region = screen.getByRole("log");
    expect(region).toHaveTextContent("<b>x</b>");
    expect(region.querySelector("b")).toBeNull();
  });
});
