// The history of the balance in the section "Balance" (F5).
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DAY_MS, entry, openAccount, PAYMENT_ID, pixPayment } from "./account-server.ts";

const yesterday = new Date(Date.now() - DAY_MS).toISOString();

const history = [
  entry(1, "purchase", 8),
  entry(2, "lesson", -1, { lesson_starts_at: yesterday }),
  entry(3, "manual", 2, { comment: "Подарок за проект" }),
];

const rowOf = (text: string | RegExp) => screen.getByText(text).closest("li")!;

/** True when `later` comes after `earlier` on the page. */
const follows = (earlier: Node, later: Node): boolean =>
  (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the history of the balance", () => {
  it("shows each change with what is left after it, the newest first", async () => {
    openAccount("/account/payments", { left: { group: 9 }, history });
    expect(await screen.findByText("История баланса")).toBeVisible();
    const bought = await waitFor(() => rowOf("Покупка уроков"));
    expect(bought).toHaveTextContent("+8");
    expect(bought).toHaveTextContent("осталось 8");
    // A lesson row is named by its date; the rule under the balance has no digits
    const attended = rowOf(/^Урок .*\d/);
    expect(attended).toHaveTextContent("−1");
    expect(attended).toHaveTextContent("осталось 7");
    const given = rowOf("Изменение от школы");
    expect(given).toHaveTextContent("Подарок за проект");
    expect(given).toHaveTextContent("+2");
    expect(given).toHaveTextContent("осталось 9");
    expect(follows(given, attended)).toBe(true);
    expect(follows(attended, bought)).toBe(true);
  });

  it("adds older rows with the button and hides it after the last ones", async () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      entry(index + 1, "manual", 1, { comment: `Запись ${index + 1}` }),
    );
    openAccount("/account/payments", { left: { group: 60 }, history: many });
    expect(await screen.findByText("Запись 60")).toBeVisible();
    expect(screen.getByText("Запись 11")).toBeVisible();
    expect(screen.queryByText("Запись 10")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Показать ещё" }));
    expect(await screen.findByText("Запись 1")).toBeVisible();
    expect(screen.getByText("Запись 60")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Показать ещё" })).toBeNull();
  });

  it("shows no history while lessons are not counted", async () => {
    const counted = openAccount("/account/payments", { left: { group: 9 }, history });
    expect(await screen.findByText("История баланса")).toBeVisible();
    counted.unmount();

    openAccount("/account/payments");
    expect(await screen.findByText("Купить уроки")).toBeVisible();
    expect(screen.queryByText("История баланса")).toBeNull();
  });

  it("reads the history again after a payment", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { server } = openAccount(`/account/payments?payment=${PAYMENT_ID}`, {
      left: { group: 1 },
      history: [entry(1, "manual", 1, { comment: "Пробный урок" })],
      payments: [pixPayment()],
    });
    expect(await screen.findByText("Пробный урок")).toBeVisible();
    expect(screen.queryByText("Покупка уроков")).toBeNull();

    server.payments = [pixPayment({ status: "paid", paid_at: new Date().toISOString(), checkout: null })];
    server.left = { group: 11 };
    server.history = [...server.history, entry(2, "purchase", 10)];
    await act(() => vi.advanceTimersByTimeAsync(3000));

    expect(await screen.findByText("Покупка уроков")).toBeVisible();
    expect(screen.getByText("Групповые уроки: осталось 11")).toBeVisible();
  });
});

describe("what the history says when something is not as usual", () => {
  // F11
  it.fails("says that the older rows did not come, and adds them on another try", async () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      entry(index + 1, "manual", 1, { comment: `Запись ${index + 1}` }),
    );
    const { server } = openAccount("/account/payments", { left: { group: 60 }, history: many });
    expect(await screen.findByText("Запись 60")).toBeVisible();
    server.down.add("/api/my/balance/history");
    fireEvent.click(screen.getByRole("button", { name: "Показать ещё" }));
    expect(await screen.findByText("Не удалось загрузить записи.")).toBeVisible();

    server.down.clear();
    fireEvent.click(screen.getByRole("button", { name: "Показать ещё" }));
    expect(await screen.findByText("Запись 1")).toBeVisible();
    expect(screen.queryByText("Не удалось загрузить записи.")).toBeNull();
  });
});
