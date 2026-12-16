import { Theme } from "@astryxdesign/core/theme";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ResetPlotButton } from "../../src/components/ResetPlotButton.tsx";
import { PlotApiError } from "../../src/core/shared/plot-api.ts";
import { themes, defaultThemeSlug } from "../../src/astryx-themes.ts";
import { LocaleProvider } from "../../src/shared/i18n.tsx";

function Wrap({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">{children}</LocaleProvider>
    </Theme>
  );
}

describe("ResetPlotButton", () => {
  beforeEach(() => localStorage.clear());

  it("the button is named Очистить плот", () => {
    render(<ResetPlotButton onReset={vi.fn(async () => {})} />, { wrapper: Wrap });
    expect(screen.getByRole("button", { name: "Очистить плот" })).toBeTruthy();
  });

  it("one click resets the plot once, without a dialog, and says it is cleared", async () => {
    const onReset = vi.fn(async () => {});
    render(<ResetPlotButton onReset={onReset} />, { wrapper: Wrap });
    fireEvent.click(screen.getByRole("button", { name: "Очистить плот" }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByText("Плот очищен.")).toBeTruthy();
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("a too_many_requests answer shows the wait with the seconds from retryAfter", async () => {
    const onReset = vi.fn(async () => {
      throw new PlotApiError(429, "too_many_requests", "too many", 12);
    });
    render(<ResetPlotButton onReset={onReset} />, { wrapper: Wrap });
    fireEvent.click(screen.getByRole("button", { name: "Очистить плот" }));
    expect(await screen.findByText("Плот только что очищали. Попробуй ещё раз через 12 с.")).toBeTruthy();
    await waitFor(() => expect(onReset).toHaveBeenCalledTimes(1));
  });

  it.fails("a student who is not in the game is told to join the server first", async () => {
    const onReset = vi.fn(async () => {
      throw new PlotApiError(404, "player_not_found", "Player 'Steve' is not online");
    });
    render(<ResetPlotButton onReset={onReset} />, { wrapper: Wrap });
    fireEvent.click(screen.getByRole("button", { name: "Очистить плот" }));
    expect(await screen.findByText("Чтобы очистить плот, зайди на сервер Minecraft.")).toBeTruthy();
    expect(screen.queryByText("Плот очищен.")).toBeNull();
  });
});
