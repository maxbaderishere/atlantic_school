import { Theme } from "@astryxdesign/core/theme";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { RunButtons } from "../../src/components/RunButtons.tsx";
import type { RunButtonsProps } from "../../src/components/RunButtons.tsx";
import { themes, defaultThemeSlug } from "../../src/astryx-themes.ts";
import { LocaleProvider } from "../../src/shared/i18n.tsx";

function Wrap({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">{children}</LocaleProvider>
    </Theme>
  );
}

const base: RunButtonsProps = {
  canRun: true,
  stopDisabled: true,
  onRun: vi.fn(),
  onStop: vi.fn(),
};

describe("RunButtons", () => {
  it("Start and Stop stand side by side; while nothing runs only Start works", () => {
    render(<RunButtons {...base} />, { wrapper: Wrap });
    const [start, stop] = screen.getAllByRole("button");
    expect(start).toHaveAccessibleName("Старт");
    expect(stop).toHaveAccessibleName("Стоп");
    expect(start).not.toHaveAttribute("aria-disabled");
    expect(stop).toHaveAttribute("aria-disabled", "true");
  });

  it("while a program runs Stop works and Start waits", () => {
    const onStop = vi.fn();
    render(<RunButtons {...base} canRun={false} stopDisabled={false} onStop={onStop} />, { wrapper: Wrap });
    expect(screen.getByRole("button", { name: "Старт" })).toHaveAttribute("aria-disabled", "true");
    screen.getByRole("button", { name: "Стоп" }).click();
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it("Start is green and Stop is red: the school theme's run and stop variants", () => {
    render(<RunButtons {...base} />, { wrapper: Wrap });
    expect(screen.getByRole("button", { name: "Старт" }).closest("[data-variant]")).toHaveAttribute(
      "data-variant",
      "run",
    );
    expect(screen.getByRole("button", { name: "Стоп" }).closest("[data-variant]")).toHaveAttribute(
      "data-variant",
      "stop",
    );
  });

  it("Start is disabled until it can run", () => {
    render(<RunButtons {...base} canRun={false} />, { wrapper: Wrap });
    expect(screen.getByRole("button", { name: "Старт" })).toHaveAttribute("aria-disabled", "true");
  });

  it("while Python loads, Start shows it is busy and does not run", () => {
    const onRun = vi.fn();
    render(<RunButtons {...base} canRun={false} preparing onRun={onRun} />, { wrapper: Wrap });
    const start = screen.getByRole("button", { name: "Старт" });
    expect(start).toHaveAttribute("aria-busy", "true");
    expect(start).toHaveAttribute("aria-disabled", "true");
    start.click();
    expect(onRun).not.toHaveBeenCalled();
  });
});
