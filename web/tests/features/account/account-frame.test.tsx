// The pages of the account have their own addresses, and the side menu leads between them (F3, F7).
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lesson, openAccount, PAYMENT_ID, pixPayment } from "./account-server.ts";

const link = (name: string) => screen.getByRole("link", { name });

const student = () => ({
  left: { group: 5 },
  lessons: [lesson(1, "Alpha", -2)],
});

afterEach(() => vi.unstubAllGlobals());

describe("the pages of the account", () => {
  it("open one after another from the side menu, which marks the open one", async () => {
    const { router } = openAccount("/account/profile", student());
    await screen.findByRole("link", { name: "Профиль" });
    for (const [name, path, content] of [
      ["Расписание", "/account/lessons", "Прошедшие уроки"],
      ["Баланс", "/account/payments", "Купить уроки"],
      ["Все курсы", "/account/progress", "Пройдено уроков: 0 из 36"],
      ["Профиль", "/account/profile", "Обо мне"],
    ] as const) {
      fireEvent.click(link(name));
      await waitFor(() => expect(router.state.location.pathname).toBe(path));
      expect(await screen.findByText(content)).toBeVisible();
      expect(link(name)).toHaveAttribute("aria-current", "page");
    }
  });

  it("give a teacher no balance, and take them from its address to the profile", async () => {
    const { router, asked } = openAccount("/account/payments", { role: "teacher" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/account/profile"));
    expect(await screen.findByRole("link", { name: "Все курсы" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Баланс" })).toBeNull();
    expect(asked("/api/my/balance")).toHaveLength(0);
  });

  it("open the payment a provider page came back with in the balance", async () => {
    const { router } = openAccount(`/account?payment=${PAYMENT_ID}`, {
      ...student(),
      payments: [pixPayment()],
    });
    expect(await screen.findByRole("img", { name: "QR-код Pix" })).toBeVisible();
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(router.state.location.pathname).toBe("/account/payments");
    expect(router.state.location.search).toBe(`?payment=${PAYMENT_ID}`);
  });

  it("ask a guest to sign in and remember the page", async () => {
    const { router } = openAccount("/account/lessons", { guest: true });
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(router.state.location.search).toBe("?next=%2Faccount%2Flessons");
  });

  it("go back to the previous page with one step of the browser", async () => {
    const { router } = openAccount("/account/lessons", student());
    fireEvent.click(await screen.findByRole("link", { name: "Профиль" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/account/profile"));
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/account/lessons");
  });

  it("stay where they are on a click that opens a new tab", async () => {
    const { router } = openAccount("/account/profile", student());
    const lessons = await screen.findByRole("link", { name: "Расписание" });
    fireEvent.click(lessons, { ctrlKey: true });
    fireEvent.click(lessons, { metaKey: true });
    await act(async () => {});
    expect(router.state.location.pathname).toBe("/account/profile");
  });
});
