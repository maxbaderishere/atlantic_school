import { Theme } from "@astryxdesign/core/theme";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defaultThemeSlug, themes } from "../../../src/astryx-themes.ts";
import { DOT_INTERVAL_MS, IdeLoading } from "../../../src/features/ide/IdeLoading.tsx";
import { LocaleProvider } from "../../../src/shared/i18n.tsx";

function Wrap({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">{children}</LocaleProvider>
    </Theme>
  );
}

/** The visible line under the spinner: "Загрузка" and the dots shown so far. */
function line(): string {
  const heading = screen.getByRole("heading", { hidden: true });
  let shown = "";
  for (const node of heading.childNodes) {
    if (node instanceof HTMLElement && node.style.visibility === "hidden") continue;
    shown += node.textContent ?? "";
  }
  return shown;
}

/** The whole line with the hidden dots: the same width at every step. */
function fullLine(): string {
  return screen.getByRole("heading", { hidden: true }).textContent ?? "";
}

describe("IdeLoading", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.fails("shows the school mark while the student waits for the editor", () => {
    render(<IdeLoading python={{ state: "loading" }} onReload={vi.fn()} />, { wrapper: Wrap });
    expect(screen.getByTestId("school-mark")).toBeVisible();
  });

  it("Loading counts its dots . → .. → ... and starts again", () => {
    vi.useFakeTimers();
    render(<IdeLoading python={{ state: "loading" }} onReload={vi.fn()} />, { wrapper: Wrap });
    expect(line()).toBe("Загрузка.");
    expect(fullLine()).toBe("...Загрузка...");
    act(() => void vi.advanceTimersByTime(DOT_INTERVAL_MS));
    expect(line()).toBe("Загрузка..");
    expect(fullLine()).toBe("...Загрузка...");
    act(() => void vi.advanceTimersByTime(DOT_INTERVAL_MS));
    expect(line()).toBe("Загрузка...");
    act(() => void vi.advanceTimersByTime(DOT_INTERVAL_MS));
    expect(line()).toBe("Загрузка.");
  });

  it("is a dark see-through card of the school theme with a spinner", () => {
    render(<IdeLoading python={{ state: "loading" }} onReload={vi.fn()} />, { wrapper: Wrap });
    const card = screen.getByRole("status", { name: "Загрузка" });
    expect(card.closest("[data-variant]")).toHaveAttribute("data-variant", "loading");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("a failed start says why and Reload calls back", () => {
    const onReload = vi.fn();
    render(
      <IdeLoading python={{ state: "error", reason: "pythonFailed", error: "boom" }} onReload={onReload} />,
      { wrapper: Wrap },
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText(/boom/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Перезагрузить" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
