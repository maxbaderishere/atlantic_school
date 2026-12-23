// The account is split into sections with their own addresses (F3, F7).
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lesson, openAccount, PAYMENT_ID, pixPayment } from "./account-server.ts";

const link = (name: string) => screen.getByRole("link", { name });

/** The text that only this section shows. */
async function follow(name: string, path: string, content: () => Promise<HTMLElement>, router: Router) {
  fireEvent.click(link(name));
  await waitFor(() => expect(router.state.location.pathname).toBe(path));
  expect(await content()).toBeVisible();
  expect(link(name)).toHaveAttribute("aria-current", "true");
}

type Router = ReturnType<typeof openAccount>["router"];

const student = () => ({
  left: { group: 5 },
  lessons: [lesson(1, "Alpha", -2)],
});

afterEach(() => vi.unstubAllGlobals());

describe("the sections of the account", () => {
  // F3
  it.fails("gives a student links to the sections and opens each", async () => {
    const { router } = openAccount("/account", student());
    expect(await screen.findByRole("link", { name: "Обзор" })).toHaveAttribute("aria-current", "true");
    for (const [name, path] of [
      ["Обзор", "/account"],
      ["Уроки", "/account/lessons"],
      ["Баланс", "/account/payments"],
      ["Профиль", "/account/settings"],
    ] as const) {
      expect(link(name)).toHaveAttribute("href", path);
    }
    await follow("Уроки", "/account/lessons", () => screen.findByText("Прошедшие уроки"), router);
    await follow("Баланс", "/account/payments", () => screen.findByText("Купить уроки"), router);
    await follow(
      "Профиль",
      "/account/settings",
      () => screen.findByRole("form", { name: "Сменить пароль" }),
      router,
    );
    await follow("Обзор", "/account", () => screen.findByText("Групповые уроки: осталось 5"), router);
  });

  // F7
  it.fails("opens the courses as the fifth section", async () => {
    const { router } = openAccount("/account", student());
    await screen.findByRole("link", { name: "Курсы" });
    expect(link("Курсы")).toHaveAttribute("href", "/account/progress");
    await follow("Курсы", "/account/progress", () => screen.findByText("Пройдено уроков: 0 из 36"), router);
  });

  // F3
  it.fails("marks the section of the address as the current one", async () => {
    openAccount("/account/lessons", student());
    expect(await screen.findByRole("link", { name: "Уроки" })).toHaveAttribute("aria-current", "true");
    expect(link("Обзор")).not.toHaveAttribute("aria-current", "true");
  });

  // F3
  it.fails("gives a teacher no balance, and takes them from its address to the overview", async () => {
    const { router, asked } = openAccount("/account/payments", { role: "teacher" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/account"));
    for (const name of ["Обзор", "Уроки", "Профиль"]) {
      expect(await screen.findByRole("link", { name })).toBeVisible();
    }
    expect(screen.queryByRole("link", { name: "Баланс" })).toBeNull();
    expect(asked("/api/my/balance")).toHaveLength(0);
  });

  // F7
  it.fails("gives a teacher four sections", async () => {
    openAccount("/account", { role: "teacher" });
    for (const name of ["Обзор", "Уроки", "Курсы", "Профиль"]) {
      expect(await screen.findByRole("link", { name })).toBeVisible();
    }
    expect(screen.queryByRole("link", { name: "Баланс" })).toBeNull();
  });

  // F3
  it.fails("opens the payment a provider page came back with in the balance", async () => {
    const { router } = openAccount(`/account?payment=${PAYMENT_ID}`, {
      ...student(),
      payments: [pixPayment()],
    });
    expect(await screen.findByRole("img", { name: "QR-код Pix" })).toBeVisible();
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(router.state.location.pathname).toBe("/account/payments");
    expect(router.state.location.search).toBe(`?payment=${PAYMENT_ID}`);
  });

  // F3
  it.fails("asks a guest to sign in and remembers the section", async () => {
    const { router } = openAccount("/account/lessons", { guest: true });
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(router.state.location.search).toBe("?next=%2Faccount%2Flessons");
  });

  // F3
  it.fails("keeps the section on the screen when the profile cannot be loaded", async () => {
    openAccount("/account/lessons", { ...student(), down: ["/api/auth/me"] });
    expect(await screen.findByText("Alpha")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Попробовать ещё раз" })).toBeVisible();
  });
});
