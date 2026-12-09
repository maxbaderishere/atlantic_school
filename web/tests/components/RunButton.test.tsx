import { Theme } from "@astryxdesign/core/theme";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { PythonStatus } from "../../src/components/PythonStatus.tsx";
import { RunButton } from "../../src/components/RunButton.tsx";
import type { RunButtonProps } from "../../src/components/RunButton.tsx";
import { themes, defaultThemeSlug } from "../../src/astryx-themes.ts";
import { LocaleProvider } from "../../src/shared/i18n.tsx";

function Wrap({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">{children}</LocaleProvider>
    </Theme>
  );
}

const base: RunButtonProps = {
  canRun: true,
  running: false,
  stopDisabled: false,
  onRun: vi.fn(),
  onStop: vi.fn(),
};

describe("RunButton", () => {
  it("Start while nothing runs, Stop while a program runs, in one place", () => {
    const { rerender } = render(<RunButton {...base} />, { wrapper: Wrap });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Старт" })).toBeTruthy();
    rerender(<RunButton {...base} running />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Стоп" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Старт" })).toBeNull();
  });

  it("Start is disabled until it can run", () => {
    render(<RunButton {...base} canRun={false} />, { wrapper: Wrap });
    expect(screen.getByRole("button", { name: "Старт" })).toHaveAttribute("aria-disabled", "true");
  });

  it("the focus stays on the button when the program starts", () => {
    const { rerender } = render(<RunButton {...base} />, { wrapper: Wrap });
    screen.getByRole("button", { name: "Старт" }).focus();
    rerender(<RunButton {...base} running stopDisabled={false} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Стоп" }));
  });
});

describe("PythonStatus", () => {
  it("the status dot says why", () => {
    render(<PythonStatus state="error" tooltip="Python не запустился: x" />, { wrapper: Wrap });
    expect(screen.getByLabelText("Python не запустился: x")).toBeTruthy();
  });
});
