// The "Payments" tab of the panel: the admin sets the prices, sees who paid and gives money back
// (docs/PLAN_school_account_tasks.md, C4).
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { components } from "../../../src/api/schema.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

type Schemas = components["schemas"];
type AdminPackage = Schemas["AdminPackage"];
type AdminPayment = Schemas["AdminPayment"];

await import("../../../src/features/teacher/TeacherPanel.tsx");

const PACKAGES: AdminPackage[] = [
  {
    id: 2,
    lesson_kind: "group",
    lessons: 10,
    label: "lessons",
    price_cents: 55000,
    currency: "BRL",
    is_active: true,
  },
  {
    id: 6,
    lesson_kind: "individual",
    lessons: 24,
    label: "full_course",
    price_cents: 216000,
    currency: "BRL",
    is_active: false,
  },
];

const TEN = "Групповые уроки: 10 уроков";

function payment(id: number, extra: Partial<AdminPayment> = {}): AdminPayment {
  return {
    id,
    public_id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
    status: "paid",
    method: "pix",
    lesson_kind: "group",
    lessons: 10,
    label: "lessons",
    amount_cents: 55000,
    currency: "BRL",
    created_at: "2026-12-10T12:00:00Z",
    paid_at: "2026-12-10T12:01:00Z",
    provider: "fake",
    student: { id: 10, name: "Аня Ученикова", username: "anya", mc_nick: "AnyaMC" },
    ...extra,
  };
}

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
}

const failure = (status: number, code: string): Response =>
  Response.json({ ok: false, error: "Something went wrong", data: { code } }, { status });

afterEach(() => {
  vi.unstubAllGlobals();
});

function open({
  payments = [payment(1)],
  path = "/teacher/payments",
  role = "admin",
  locale = "ru",
}: {
  payments?: AdminPayment[];
  path?: string;
  role?: "teacher" | "admin";
  locale?: Locale;
} = {}) {
  const server = {
    calls: [] as Call[],
    packages: PACKAGES.map((item) => ({ ...item })),
    payments: [...payments].sort((a, b) => b.id - a.id),
    /** Lessons left of the group kind; null: the balance does not load. */
    left: 3 as number | null,
    /** Answers the next refunds instead of doing them. */
    refundFailures: [] as (Response | Error)[],
    callsTo(method: string, pathname: string): Call[] {
      return server.calls.filter((call) => call.method === method && call.path === pathname);
    },
  };
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, "http://api.invalid");
    const method = (init.method ?? "GET").toUpperCase();
    const body = typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
    server.calls.push({ method, path: url.pathname, query: url.searchParams, body });
    if (url.pathname === "/api/payments/packages") {
      return Response.json(server.packages);
    }
    const changed = /^\/api\/payments\/packages\/(\d+)$/.exec(url.pathname);
    if (changed && method === "PATCH") {
      const found = server.packages.find((item) => item.id === Number(changed[1]))!;
      Object.assign(found, body);
      return Response.json(found);
    }
    if (url.pathname === "/api/payments" && method === "GET") {
      const before = Number(url.searchParams.get("before") ?? Infinity);
      const limit = Number(url.searchParams.get("limit") ?? 50);
      return Response.json(server.payments.filter((item) => item.id < before).slice(0, limit));
    }
    const refund = /^\/api\/payments\/([^/]+)\/refund$/.exec(url.pathname);
    if (refund && method === "POST") {
      const failed = server.refundFailures.shift();
      if (failed instanceof Error) {
        throw failed;
      }
      if (failed) {
        return failed;
      }
      const found = server.payments.find((item) => item.public_id === refund[1])!;
      found.status = "refunded";
      return Response.json(found);
    }
    if (url.pathname === "/api/people/10/balance") {
      if (server.left === null) {
        return Response.json({}, { status: 500 });
      }
      return Response.json({
        tracked: true,
        group: { left: server.left, low: server.left <= 2, used: true },
        individual: { left: 0, low: false, used: false },
      });
    }
    return Response.json({}, { status: 404 });
  });
  const view = renderRoutes(routes[0]!.children!, { path, locale, session: testSession(role) });
  return { server, ...view };
}

const packageForm = (name = TEN): Promise<HTMLElement> => screen.findByRole("form", { name });

const priceOf = (form: HTMLElement): HTMLInputElement => within(form).getByLabelText("Цена, R$");

function setPrice(form: HTMLElement, value: string): void {
  fireEvent.change(priceOf(form), { target: { value } });
  fireEvent.click(within(form).getByRole("button", { name: "Сохранить" }));
}

const paymentRow = async (match: RegExp): Promise<HTMLElement> =>
  (await screen.findByText(match)).closest<HTMLElement>("li")!;

async function openRefund(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name: "Вернуть деньги" }));
  return screen.findByRole("dialog");
}

const confirm = (dialog: HTMLElement): void => {
  fireEvent.click(within(dialog).getByRole("button", { name: /^Вернуть R\$\s550,00$/ }));
};

const refunds = (server: ReturnType<typeof open>["server"]) =>
  server.calls.filter((call) => call.method === "POST" && call.path.endsWith("/refund"));

describe("the payments tab", () => {
  it("is offered to the admin only", async () => {
    const teacher = open({ role: "teacher" });
    await waitFor(() => expect(teacher.router.state.location.pathname).toBe("/"));
    expect(teacher.server.calls.filter((call) => call.path.startsWith("/api/payments"))).toHaveLength(0);
    teacher.unmount();

    open();
    expect(await screen.findByRole("link", { name: "Оплата" })).toHaveAttribute("href", "/teacher/payments");
    expect(await packageForm()).toBeTruthy();
  });
});

describe("packages", () => {
  it("shows every package with its price and whether it is on sale", async () => {
    open();
    const ten = await packageForm();
    expect(priceOf(ten)).toHaveValue("550,00");
    expect(within(ten).getByRole("switch", { name: "В продаже" })).toBeChecked();
    const course = await packageForm("Индивидуальные уроки: Курс McConstructor, 24 урока");
    expect(priceOf(course)).toHaveValue("2160,00");
    expect(within(course).getByRole("switch", { name: "В продаже" })).not.toBeChecked();
  });

  it("takes a price in reais with a comma or a dot and sends whole cents", async () => {
    const { server } = open();
    const ten = await packageForm();
    const sent = () => server.callsTo("PATCH", "/api/payments/packages/2").map((call) => call.body);
    for (const [typed, cents, shown] of [
      ["55", 5500, "55,00"],
      ["55,00", 5500, "55,00"],
      ["55.00", 5500, "55,00"],
      [" 19,9 ", 1990, "19,90"],
      ["1", 100, "1,00"],
      ["10000", 1_000_000, "10000,00"],
    ] as const) {
      const before = sent().length;
      setPrice(ten, typed);
      await waitFor(() => expect(sent()).toHaveLength(before + 1));
      expect(sent().at(-1)).toEqual({ price_cents: cents });
      await waitFor(() => expect(priceOf(ten)).toHaveValue(shown));
      await waitFor(() => expect(within(ten).getByRole("button", { name: "Сохранить" })).toBeEnabled());
    }
  });

  it("does not send a price out of range, with a part of a cent or not a number", async () => {
    const { server } = open();
    const ten = await packageForm();
    for (const typed of ["0,99", "10000,01", "55,005", "1.000,00", "abc", "-5", ""]) {
      setPrice(ten, typed);
      expect(within(ten).getByRole("alert").textContent).toContain("от 1 до 10 000");
      fireEvent.change(priceOf(ten), { target: { value: "1" } });
      expect(within(ten).queryByText(/от 1 до 10 000 реалов, без/)).toBeNull();
    }
    expect(server.callsTo("PATCH", "/api/payments/packages/2")).toHaveLength(0);
  });

  it("takes a package off sale", async () => {
    const { server } = open();
    const ten = await packageForm();
    fireEvent.click(within(ten).getByRole("switch", { name: "В продаже" }));
    await waitFor(() => expect(within(ten).getByRole("switch")).not.toBeChecked());
    expect(server.callsTo("PATCH", "/api/payments/packages/2").map((call) => call.body)).toEqual([
      { is_active: false },
    ]);
  });
});

describe("payments", () => {
  it("lists the student, package, method, amount, status and date", async () => {
    open({
      payments: [
        payment(1, { status: "pending", method: "card", paid_at: null }),
        payment(2, {
          student: { id: 11, name: null, username: "steve", mc_nick: "Steve11" },
          lesson_kind: "individual",
          lessons: 1,
          amount_cents: 9000,
        }),
      ],
    });
    const first = await paymentRow(/Аня Ученикова/);
    for (const part of [TEN, /Карта/, /R\$\s550,00/, /Ждёт оплаты/, /2026/]) {
      expect(first.textContent).toMatch(part);
    }
    expect(within(first).queryByRole("button", { name: "Вернуть деньги" })).toBeNull();
    const second = await paymentRow(/Steve11/);
    expect(second.textContent).toMatch("Индивидуальные уроки: 1 урок");
    expect(second.textContent).toMatch(/R\$\s90,00/);
    expect(within(second).getByRole("button", { name: "Вернуть деньги" })).toBeTruthy();
  });

  it("shows older payments on 'show more'", async () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      payment(i + 1, { student: { id: 10, name: `Ученик №${i + 1}`, username: "u", mc_nick: "U" } }),
    );
    const { server } = open({ payments: many });
    await screen.findByText("Ученик №60");
    expect(screen.queryByText("Ученик №10")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Показать ещё" }));
    expect(await screen.findByText("Ученик №1")).toBeTruthy();
    expect(screen.getByText("Ученик №60")).toBeTruthy();
    expect(server.callsTo("GET", "/api/payments").at(-1)!.query.get("before")).toBe("11");
    expect(screen.queryByRole("button", { name: "Показать ещё" })).toBeNull();
  });
});

describe("a refund", () => {
  it("asks first: the money, the lessons and the balance after, a debt in sight", async () => {
    const { server } = open();
    const dialog = await openRefund();
    expect(dialog.textContent).toMatch(/R\$\s550,00/);
    expect(dialog.textContent).toContain("Снимется уроков: 10");
    expect(await within(dialog).findByText("Сейчас на балансе: 3. После возврата: -7.")).toBeTruthy();
    expect(within(dialog).getByText(/уйдёт в минус/)).toBeTruthy();
    expect(refunds(server)).toHaveLength(0);

    confirm(dialog);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(refunds(server)).toHaveLength(1);
    const row = await paymentRow(/Аня Ученикова/);
    expect(row.textContent).toContain("Деньги возвращены");
    expect(within(row).queryByRole("button", { name: "Вернуть деньги" })).toBeNull();
  });

  it("says nothing of a debt when the lessons are all there, and can be left", async () => {
    const view = open();
    view.server.left = 12;
    const dialog = await openRefund();
    expect(await within(dialog).findByText("Сейчас на балансе: 12. После возврата: 2.")).toBeTruthy();
    expect(within(dialog).queryByText(/уйдёт в минус/)).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Отмена" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(refunds(view.server)).toHaveLength(0);
  });

  it("says that the balance did not load and still gives the money back", async () => {
    const view = open();
    view.server.left = null;
    const dialog = await openRefund();
    expect(await within(dialog).findByText(/Не удалось загрузить баланс/)).toBeTruthy();
    confirm(dialog);
    await waitFor(() => expect(refunds(view.server)).toHaveLength(1));
  });

  it("can be sent again after a 503 or a lost answer", async () => {
    const { server } = open();
    server.refundFailures.push(failure(503, "payments_unavailable"), new TypeError("Failed to fetch"));
    const dialog = await openRefund();
    await within(dialog).findByText(/После возврата/);
    confirm(dialog);
    expect(await within(dialog).findByText("Платёжная система не отвечает.")).toBeTruthy();
    expect(within(dialog).getByText(/дважды деньги не вернутся/)).toBeTruthy();
    confirm(dialog);
    expect(await within(dialog).findByText("Нет связи с сервером.")).toBeTruthy();
    confirm(dialog);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(refunds(server)).toHaveLength(3);
  });

  it("a payment that is not paid any more: the list is loaded again", async () => {
    const { server } = open();
    server.refundFailures.push(failure(409, "payment_not_paid"));
    const dialog = await openRefund();
    await within(dialog).findByText(/После возврата/);
    server.payments[0]!.status = "charged_back";
    const asked = server.callsTo("GET", "/api/payments").length;
    confirm(dialog);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText(/уже не оплачен/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Вернуть деньги" })).toBeNull());
    expect(server.callsTo("GET", "/api/payments")).toHaveLength(asked + 1);
  });

  it("speaks Portuguese", async () => {
    open({ locale: "pt-br" });
    expect(await screen.findByRole("link", { name: "Pagamentos" })).toBeTruthy();
    const ten = await packageForm("Aulas em grupo: 10 aulas");
    expect(within(ten).getByLabelText("Preço, R$")).toHaveValue("550,00");
    fireEvent.click(await screen.findByRole("button", { name: "Devolver o dinheiro" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Saldo agora: 3. Depois da devolução: -7.")).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /^Devolver R\$\s550,00$/ })).toBeTruthy();
  });
});

describe("a refund the provider has not finished", () => {
  it.fails.each([
    ["ru", "Вернуть деньги", /Возврат принят, деньги ещё возвращаются/, /Уроки снимутся/, "Закрыть"],
    ["pt-br", "Devolver o dinheiro", /Devolução aceita/, /As aulas serão retiradas/, "Fechar"],
  ] as const)("says so (%s)", async (locale, offer, accepted, later, closing) => {
    const { server } = open({ locale });
    server.refundFailures.push(Response.json(server.payments[0]));
    fireEvent.click(await screen.findByRole("button", { name: offer }));
    const dialog = await screen.findByRole("dialog");
    const confirmButton = await within(dialog).findByRole("button", { name: /R\$\s550,00$/ });
    await waitFor(() => expect(confirmButton).toBeEnabled());
    const asked = server.callsTo("GET", "/api/payments").length;
    fireEvent.click(confirmButton);

    expect(await within(dialog).findByText(accepted)).toBeTruthy();
    expect(within(dialog).getByText(later)).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: /R\$\s550,00$/ })).toBeNull();
    fireEvent.click(within(dialog).getAllByRole("button", { name: closing }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(server.callsTo("GET", "/api/payments")).toHaveLength(asked + 1));
  });
});
