import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Theme } from "@astryxdesign/core/theme";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { PythonStatus } from "../../src/components/PythonStatus.tsx";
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

describe("PythonStatus", () => {
  it("the status dot says why", () => {
    render(<PythonStatus state="error" tooltip="Python не запустился: x" />, { wrapper: Wrap });
    expect(screen.getByLabelText("Python не запустился: x")).toBeTruthy();
  });

  it("the Python dot is red on error and green when ready", () => {
    const { unmount: unmountError } = render(<PythonStatus state="error" tooltip="Python: error" />, {
      wrapper: Wrap,
    });
    const errorClass = screen.getByLabelText("Python: error").className;
    unmountError();

    const { unmount: unmountReady } = render(<PythonStatus state="ready" tooltip="Python: ready" />, {
      wrapper: Wrap,
    });
    const readyClass = screen.getByLabelText("Python: ready").className;
    unmountReady();

    const { unmount: unmountRedRef } = render(<StatusDot variant="error" label="red" tooltip="red" />, {
      wrapper: Wrap,
    });
    const redRefClass = screen.getByLabelText("red").className;
    unmountRedRef();

    const { unmount: unmountGreenRef } = render(
      <StatusDot variant="success" label="green" tooltip="green" />,
      {
        wrapper: Wrap,
      },
    );
    const greenRefClass = screen.getByLabelText("green").className;
    unmountGreenRef();

    expect(errorClass).toBe(redRefClass);
    expect(readyClass).toBe(greenRefClass);
    expect(errorClass).not.toBe(readyClass);
  });
});
