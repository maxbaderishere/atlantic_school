// Buying lessons in the personal account: the packages, Pix and the provider's page, the wait for the
// money and the student's own payments (docs/PLAN_school_account_tasks.md, C3).
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { components } from "../../../src/api/schema.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { uiText } from "../../../src/core/shared/ui-text.ts";
import { packageName } from "../../../src/features/account/payment-text.ts";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

type Schemas = components["schemas"];
type Payment = Schemas["Payment"];
type Package = Schemas["Package"];
type Method = Payment["method"];

const accountRoutes = routes[0]!.children!;
const PAY_URL = "https://pay.example/checkout/1";

const PACKAGES: Package[] = [
  {
    id: 1,
    lesson_kind: "group",
    lessons: 1,
    label: "lessons",
    price_cents: 6000,
    currency: "BRL",
  },
  {
    id: 2,
    lesson_kind: "group",
    lessons: 10,
    label: "lessons",
    price_cents: 55000,
    currency: "BRL",
  },
  {
    id: 6,
    lesson_kind: "individual",
    lessons: 24,
    label: "full_course",
    price_cents: 216000,
    currency: "BRL",
  },
];

function pix(minutes = 60): Payment["checkout"] {
  return {
    kind: "pix",
    copy_paste: "PIX-CODE-123",
    expires_at: new Date(Date.now() + minutes * 60_000).toISOString(),
  };
}

function payment(extra: Partial<Payment> = {}): Payment {
  return {
    public_id: "11111111-1111-4111-8111-111111111111",
    status: "pending",
    method: "pix",
    lesson_kind: "group",
    lessons: 10,
    label: "lessons",
    amount_cents: 55000,
    currency: "BRL",
    created_at: new Date().toISOString(),
    paid_at: null,
    checkout: pix(),
    ...extra,
  };
}

interface Sent {
  key: string | null;
  body: Schemas["PaymentCreate"];
}

function open({
  methods = ["pix", "card", "paypal"],
  mine = [],
  locale = "ru",
  path = "/account/payments",
  role = "student",
}: {
  methods?: Method[];
  mine?: Payment[];
  locale?: Locale;
  path?: string;
  role?: "student" | "teacher";
} = {}) {
  const session = testSession(role);
  const server = {
    /** What GET /api/payments/{id} and the list answer; null is 404. */
    payment: mine[0] ?? null,
    mine,
    groupLeft: 1,
    /** The packages cannot be read. */
    shopDown: false,
    /** Answers of POST /api/payments, one for each request. */
    start: vi.fn<(sent: Sent) => Response | Promise<Response>>(({ body }) => {
      const made = payment({
        method: body.method,
        checkout: body.method === "pix" ? pix() : { kind: "redirect", url: PAY_URL },
      });
      server.payment = made;
      server.mine = [made];
      return Response.json(made);
    }),
    show: vi.fn(() => (server.payment ? Response.json(server.payment) : Response.json({}, { status: 404 }))),
  };
  const fetch = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
    const { pathname } = new URL(url, "http://test.local");
    switch (pathname) {
      case "/api/auth/me":
        return Response.json({ ...session.user, name: "Максим Петров" });
      case "/api/my/lessons":
        return Response.json([]);
      case "/api/my/balance":
        return Response.json({
          tracked: true,
          group: { left: server.groupLeft, low: server.groupLeft <= 2, used: true },
          individual: { left: 0, low: false, used: false },
        });
      case "/api/my/packages":
        if (server.shopDown) {
          return new Response(null, { status: 503 });
        }
        return Response.json({ methods, packages: methods.length ? PACKAGES : [] });
      case "/api/my/payments":
        return Response.json(server.mine);
      case "/api/payments":
        return server.start({
          key: new Headers(init?.headers).get("Idempotency-Key"),
          body: JSON.parse(init?.body as string) as Sent["body"],
        });
      case "/api/my/balance/history":
      case "/api/my/progress":
      case "/api/projects":
        return Response.json([]);
      default:
        if (pathname.startsWith("/api/payments/")) {
          return server.show();
        }
        throw new Error(`Unexpected request: ${url}`);
    }
  });
  vi.stubGlobal("fetch", fetch);
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  const view = renderRoutes(accountRoutes, { path, session, locale });
  const asked = (start: string) => fetch.mock.calls.filter(([url]) => url.startsWith(start));
  return { ...view, server, fetch, assign, asked };
}

/** The "Buy" button next to the package with this name, under the heading of its kind. */
async function buy(name: string, button = "Купить"): Promise<void> {
  const item = (await screen.findByText(name)).closest("li")!;
  fireEvent.click(within(item).getByRole("button", { name: button }));
}

const dialog = () => within(screen.getByRole("dialog"));

function typeEmail(value = "mae@example.com"): void {
  fireEvent.change(dialog().getByRole("textbox", { name: /Почта плательщика/ }), {
    target: { value },
  });
}

const pay = () => fireEvent.click(dialog().getByRole("button", { name: "Оплатить" }));

/** Buys ten group lessons by Pix and waits for the code. */
async function buyByPix(): Promise<void> {
  await buy("10 уроков");
  typeEmail();
  pay();
  await screen.findByRole("img", { name: "QR-код Pix" });
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "hidden");
});

describe("the packages in the account", () => {
  it("shows nothing about buying while the school takes no payments", async () => {
    const { asked } = open({ methods: [] });
    await waitFor(() => expect(asked("/api/my/packages")).not.toHaveLength(0));
    expect(await screen.findByText("Групповые уроки: остался 1")).toBeVisible();
    expect(screen.queryByText("Купить уроки")).toBeNull();
    expect(screen.queryByRole("button", { name: "Купить" })).toBeNull();
    expect(asked("/api/my/payments")).toHaveLength(0);
  });

  it("lists the packages of both kinds with the price and the price of a lesson", async () => {
    open();
    expect(await screen.findByText("Купить уроки")).toBeVisible();
    const ten = screen.getByText("10 уроков").closest("li")!;
    expect(within(ten).getByText("R$ 550,00")).toBeVisible();
    expect(within(ten).getByText("R$ 55,00 за урок")).toBeVisible();
    expect(screen.getByText("1 урок")).toBeVisible();
    const course = screen.getByText("Курс McConstructor, 24 урока").closest("li")!;
    expect(within(course).getByText("R$ 90,00 за урок")).toBeVisible();
    expect(screen.getByText("Групповые уроки")).toBeVisible();
    expect(screen.getByText("Индивидуальные уроки")).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Купить" })).toHaveLength(3);
  });

  it("names the package of the Python course", () => {
    const course = { lessons: 36, label: "python_course" as const };
    expect(packageName(course, "ru", uiText("ru"))).toBe("Курс Python, 36 уроков");
    expect(packageName(course, "pt-br", uiText("pt-br"))).toBe("Curso de Python, 36 aulas");
  });

  it("says in the dialog which lessons are bought", async () => {
    open();
    await buy("10 уроков");
    expect(dialog().getByText("Групповые уроки: 10 уроков")).toBeVisible();
  });

  it("speaks Portuguese", async () => {
    open({ locale: "pt-br" });
    expect(await screen.findByText("Comprar aulas")).toBeVisible();
    await buy("10 aulas", "Comprar");
    expect(dialog().getByRole("textbox", { name: /E-mail de quem paga/ })).toBeVisible();
    expect(dialog().getByRole("button", { name: "Pagar" })).toBeVisible();
  });
});

describe("paying by Pix", () => {
  it("asks for the address, then shows the code, its QR and until when to pay", async () => {
    const writeText = vi.fn(async () => {});
    const { server } = open();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await buy("10 уроков");
    expect(dialog().getByRole("textbox", { name: /Почта плательщика/ })).toHaveAttribute(
      "autocomplete",
      "email",
    );
    pay();
    expect(await dialog().findByRole("alert")).toHaveTextContent("Введите адрес почты");
    expect(server.start).not.toHaveBeenCalled();

    typeEmail();
    pay();
    expect(await screen.findByRole("img", { name: "QR-код Pix" })).toBeVisible();
    expect(server.start.mock.calls[0]![0].body).toEqual({
      package_id: 2,
      method: "pix",
      payer_email: "mae@example.com",
    });
    expect(server.start.mock.calls[0]![0].key).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(dialog().getByText("PIX-CODE-123")).toBeVisible();
    expect(dialog().getByText(/Оплатить до \d\d:\d\d/)).toBeVisible();
    fireEvent.click(dialog().getByRole("button", { name: "Скопировать код" }));
    expect(writeText).toHaveBeenCalledWith("PIX-CODE-123");
    expect(await dialog().findByText("Код скопирован.")).toBeVisible();
    expect(JSON.stringify({ ...localStorage })).not.toContain("mae@");
  });

  it("asks for the address for a card too, but not for PayPal", async () => {
    const { server } = open();
    await buy("10 уроков");
    fireEvent.click(dialog().getByRole("radio", { name: "PayPal" }));
    expect(dialog().queryByRole("textbox", { name: /Почта плательщика/ })).toBeNull();
    fireEvent.click(dialog().getByRole("radio", { name: "Карта" }));
    typeEmail();
    pay();
    await waitFor(() => expect(server.start).toHaveBeenCalled());
    expect(server.start.mock.calls[0]![0].body).toEqual({
      package_id: 2,
      method: "card",
      payer_email: "mae@example.com",
    });
  });

  it("sends one request however often the button is pressed", async () => {
    const { server } = open();
    let answer: (response: Response) => void = () => {};
    server.start.mockImplementation(() => new Promise<Response>((resolve) => (answer = resolve)));
    await buy("10 уроков");
    typeEmail();
    pay();
    pay();
    await waitFor(() => expect(server.start).toHaveBeenCalled());
    answer(Response.json(payment()));
    await screen.findByRole("img", { name: "QR-код Pix" });
    expect(server.start).toHaveBeenCalledTimes(1);
  });

  it("repeats a failed attempt with the same key and takes a new one for another method", async () => {
    const { server } = open();
    server.start
      .mockImplementationOnce(() =>
        Response.json({ data: { code: "payments_unavailable" } }, { status: 503 }),
      )
      .mockImplementationOnce(() => Promise.reject(new TypeError("offline")))
      .mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
    await buy("10 уроков");
    typeEmail();
    pay();
    expect(await dialog().findByText(/Оплата сейчас не отвечает/)).toBeVisible();
    pay();
    expect(await dialog().findByText(/Нет связи с сервером/)).toBeVisible();
    fireEvent.click(dialog().getByRole("radio", { name: "Карта" }));
    pay();
    expect(await dialog().findByText(/Нет связи с сервером/)).toBeVisible();
    fireEvent.click(dialog().getByRole("radio", { name: "Pix" }));
    typeEmail();
    pay();
    await screen.findByRole("img", { name: "QR-код Pix" });
    const keys = server.start.mock.calls.map(([sent]) => sent.key);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[1]);
    expect(keys[3]).not.toBe(keys[2]);
  });

  it.each([
    ["too_many_payments", 409, /Слишком много неоплаченных платежей/],
    ["package_not_found", 404, /Этот пакет больше не продаётся/],
    ["payment_key_reused", 409, /Нажмите «Оплатить» ещё раз/],
  ])("explains %s", async (code, status, words) => {
    const { server } = open();
    server.start.mockImplementation(() => Response.json({ data: { code } }, { status }));
    await buy("10 уроков");
    typeEmail();
    pay();
    expect(await dialog().findByRole("alert")).toHaveTextContent(words);
  });
});

describe("waiting for the money", () => {
  it("asks every three seconds, then says it is paid and renews the balance", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { server, asked } = open();
    await buyByPix();
    await wait(3100);
    expect(server.show).toHaveBeenCalledTimes(1);

    server.groupLeft = 11;
    server.payment = payment({ status: "paid", checkout: null, paid_at: new Date().toISOString() });
    server.mine = [server.payment];
    const before = asked("/api/my/payments").length;
    await wait(3000);
    expect(await dialog().findByText("Оплачено")).toBeVisible();
    expect(await screen.findByText("Групповые уроки: осталось 11")).toBeVisible();
    expect(asked("/api/my/payments").length).toBeGreaterThan(before);
    expect(screen.queryByRole("img", { name: "QR-код Pix" })).toBeNull();

    server.show.mockClear();
    await wait(10_000);
    expect(server.show).not.toHaveBeenCalled();
  });

  it("waits on through a lost connection and does not ask from a hidden tab", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { server } = open();
    await buyByPix();
    server.show.mockImplementationOnce(() => {
      throw new TypeError("offline");
    });
    await wait(3100);
    expect(screen.getByRole("img", { name: "QR-код Pix" })).toBeVisible();
    await wait(3000);
    expect(server.show).toHaveBeenCalledTimes(2);

    setHidden(true);
    server.show.mockClear();
    await wait(9000);
    expect(server.show).not.toHaveBeenCalled();
    setHidden(false);
    await wait(3100);
    expect(server.show).toHaveBeenCalled();
  });

  it("stops asking once the dialog is closed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { server } = open();
    await buyByPix();
    fireEvent.click(dialog().getByRole("button", { name: "Закрыть" }));
    server.show.mockClear();
    await wait(10_000);
    expect(server.show).not.toHaveBeenCalled();
  });

  it("hides an outdated code, keeps asking, and offers a new attempt once expired", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { server } = open();
    server.start.mockImplementationOnce(() => {
      server.payment = payment({ checkout: pix(0.05) });
      return Response.json(server.payment);
    });
    await buyByPix();
    await wait(4000);
    expect(screen.queryByRole("img", { name: "QR-код Pix" })).toBeNull();
    expect(dialog().queryByText("PIX-CODE-123")).toBeNull();
    expect(dialog().getByText(/Срок кода прошёл/)).toBeVisible();
    server.show.mockClear();
    await wait(3000);
    expect(server.show).toHaveBeenCalled();

    server.payment = payment({ status: "expired", checkout: null });
    await wait(3000);
    expect(await dialog().findByText("Время вышло")).toBeVisible();
    fireEvent.click(dialog().getByRole("button", { name: "Попробовать ещё раз" }));
    typeEmail();
    pay();
    await screen.findByRole("img", { name: "QR-код Pix" });
    const keys = server.start.mock.calls.map(([sent]) => sent.key);
    expect(keys[1]).not.toBe(keys[0]);
  });
});

describe("paying on the provider's page", () => {
  it("sends the whole tab to the page", async () => {
    const { assign, server } = open({ methods: ["paypal"] });
    await buy("10 уроков");
    expect(dialog().queryByRole("textbox")).toBeNull();
    pay();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(PAY_URL));
    expect(server.start.mock.calls[0]![0].body).toEqual({ package_id: 2, method: "paypal" });
  });

  it("opens the payment the page came back with and believes only its status", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const waiting = payment({ method: "card", checkout: { kind: "redirect", url: PAY_URL } });
    const { server, router, assign } = open({
      mine: [waiting],
      path: `/account?payment=${waiting.public_id}`,
    });
    expect(await screen.findByRole("link", { name: "Открыть страницу оплаты" })).toHaveAttribute(
      "href",
      PAY_URL,
    );
    expect(dialog().queryByText("Оплачено")).toBeNull();
    server.payment = payment({ method: "card", status: "paid", checkout: null });
    await wait(3100);
    expect(await dialog().findByText("Оплачено")).toBeVisible();
    expect(assign).not.toHaveBeenCalled();
    fireEvent.click(dialog().getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });

  it("says when there is no such payment", async () => {
    open({ path: "/account?payment=22222222-2222-4222-8222-222222222222" });
    expect(await screen.findByText("Платёж не найден.")).toBeVisible();
  });
});

describe("the student's own payments", () => {
  it("continues an unpaid Pix payment without a new one", async () => {
    const { server } = open({ mine: [payment()] });
    expect(await screen.findByText("Мои платежи")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    expect(await screen.findByRole("img", { name: "QR-код Pix" })).toBeVisible();
    expect(server.start).not.toHaveBeenCalled();
  });

  it("continues on the provider's page and offers nothing for a paid payment", async () => {
    const { assign, server } = open({
      mine: [
        payment({ method: "card", checkout: { kind: "redirect", url: PAY_URL } }),
        payment({
          public_id: "33333333-3333-4333-8333-333333333333",
          status: "paid",
          checkout: null,
        }),
      ],
    });
    fireEvent.click(await screen.findByRole("button", { name: "Продолжить" }));
    expect(assign).toHaveBeenCalledWith(PAY_URL);
    expect(screen.getAllByRole("button", { name: "Продолжить" })).toHaveLength(1);
    expect(server.start).not.toHaveBeenCalled();
  });
});

describe("the sum the server has confirmed", () => {
  /** The server answers a purchase with a price that is not the one on the screen. */
  function raised(server: ReturnType<typeof open>["server"]): void {
    server.start.mockImplementation(({ body }) => {
      const checkout: Payment["checkout"] =
        body.method === "pix" ? pix() : { kind: "redirect", url: PAY_URL };
      server.payment = payment({ method: body.method, amount_cents: 60000, checkout });
      return Response.json(server.payment);
    });
  }

  it("shows the package and the sum of the payment", async () => {
    open();
    await buyByPix();
    expect(dialog().getByText("Групповые уроки: 10 уроков")).toBeVisible();
    expect(dialog().getByText("R$ 550,00")).toBeVisible();
    expect(dialog().queryByText(/Цена изменилась/)).toBeNull();
  });

  it("says that the price has changed and reads the packages again", async () => {
    const { server, asked } = open();
    raised(server);
    await screen.findByText("10 уроков");
    const before = asked("/api/my/packages").length;
    await buyByPix();
    expect(dialog().getByText("R$ 600,00")).toBeVisible();
    expect(dialog().getByText(/Цена изменилась: было R\$\s550,00, теперь R\$\s600,00/)).toBeVisible();
    await waitFor(() => expect(asked("/api/my/packages").length).toBeGreaterThan(before));
  });

  it.each<Method>(["card", "paypal"])(
    "does not leave for the %s page by itself after a change of price",
    async (method) => {
      const { server, assign } = open({ methods: [method] });
      raised(server);
      await buy("10 уроков");
      if (method === "card") {
        typeEmail();
      }
      pay();
      expect(await dialog().findByRole("link", { name: "Открыть страницу оплаты" })).toHaveAttribute(
        "href",
        PAY_URL,
      );
      expect(dialog().getByText("R$ 600,00")).toBeVisible();
      expect(dialog().getByText(/Цена изменилась/)).toBeVisible();
      expect(assign).not.toHaveBeenCalled();
    },
  );

  it("keeps the payment on the screen when the packages cannot be read again", async () => {
    const { server, asked } = open();
    raised(server);
    await screen.findByText("10 уроков");
    const before = asked("/api/my/packages").length;
    server.shopDown = true;
    await buyByPix();
    await waitFor(() => expect(asked("/api/my/packages").length).toBeGreaterThan(before));
    await waitFor(() => expect(dialog().getByText(/Цена изменилась/)).toBeVisible());
    await act(async () => {});
    expect(dialog().getByText("R$ 600,00")).toBeVisible();
  });

  it("says the same in Portuguese", async () => {
    const { server } = open({ locale: "pt-br", methods: ["paypal"] });
    raised(server);
    await buy("10 aulas", "Comprar");
    fireEvent.click(dialog().getByRole("button", { name: "Pagar" }));
    expect(await dialog().findByText(/O preço mudou: era R\$\s550,00, agora é R\$\s600,00/)).toBeVisible();
  });
});

describe("a new purchase", () => {
  /** The server as it is with keys: a key that was seen returns its payment. */
  function remembering(server: ReturnType<typeof open>["server"]) {
    const made = new Map<string, Payment>();
    let lost = true;
    server.start.mockImplementation(({ key }) => {
      let found = made.get(key!);
      if (!found) {
        found = payment({ public_id: `44444444-4444-4444-8444-00000000000${made.size}` });
        made.set(key!, found);
        server.payment = found;
        server.mine = [found, ...server.mine];
      }
      if (lost) {
        lost = false;
        return Promise.reject(new TypeError("offline"));
      }
      return Response.json(found);
    });
    return {
      made,
      settle(): void {
        const [key, first] = [...made][0]!;
        const paid: Payment = { ...first, status: "paid", checkout: null };
        made.set(key, paid);
        server.payment = paid;
        server.mine = [paid];
      },
    };
  }

  async function loseTheAnswer(): Promise<void> {
    await buy("10 уроков");
    typeEmail();
    pay();
    await dialog().findByText(/Нет связи с сервером/);
  }

  async function buyAgain(): Promise<void> {
    await buy("10 уроков");
    typeEmail();
    pay();
    expect(await screen.findByRole("img", { name: "QR-код Pix" })).toBeVisible();
  }

  it("is a new payment after the lost one was continued from the list", async () => {
    const { server } = open();
    remembering(server);
    await loseTheAnswer();
    fireEvent.click(dialog().getByRole("button", { name: "Отмена" }));
    fireEvent.click(await screen.findByRole("button", { name: "Продолжить" }));
    fireEvent.click(dialog().getByRole("button", { name: "Закрыть" }));
    await buyAgain();
    const keys = server.start.mock.calls.map(([sent]) => sent.key);
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("is a new payment when the lost one has been paid meanwhile", async () => {
    const { server } = open();
    const keys = remembering(server);
    await loseTheAnswer();
    keys.settle();
    pay();
    expect(await screen.findByRole("img", { name: "QR-код Pix" })).toBeVisible();
    expect(dialog().queryByText("Оплачено")).toBeNull();
    expect(keys.made.size).toBe(2);
  });
});

describe("the dialog while the request is on its way", () => {
  it("does not offer to cancel", async () => {
    const { server } = open();
    let answer: (response: Response) => void = () => {};
    server.start.mockImplementation(() => new Promise<Response>((resolve) => (answer = resolve)));
    await buy("10 уроков");
    typeEmail();
    pay();
    await waitFor(() => expect(server.start).toHaveBeenCalled());
    expect(dialog().getByRole("button", { name: "Отмена" })).toHaveAttribute("aria-disabled", "true");
    answer(Response.json({ data: { code: "payments_unavailable" } }, { status: 503 }));
    await waitFor(() =>
      expect(dialog().getByRole("button", { name: "Отмена" })).not.toHaveAttribute("aria-disabled", "true"),
    );
  });
});

describe("leaving the section while a payment is being made", () => {
  async function leaveDuringPurchase(methods: Method[]) {
    const view = open({ methods });
    let answer: () => void = () => {};
    const made = payment(
      methods[0] === "pix" ? {} : { method: methods[0]!, checkout: { kind: "redirect", url: PAY_URL } },
    );
    view.server.start.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          answer = () => {
            view.server.payment = made;
            view.server.mine = [made];
            resolve(Response.json(made));
          };
        }),
    );
    await buy("10 уроков");
    if (methods[0] === "pix") typeEmail();
    pay();
    await waitFor(() => expect(view.server.start).toHaveBeenCalled());
    await act(() => view.router.navigate("/account/lessons"));
    return { ...view, answer: () => act(async () => answer()) };
  }

  const comeBack = (router: ReturnType<typeof open>["router"]) =>
    act(() => router.navigate("/account/payments"));

  // F11
  it.fails("repeats the same purchase with the same key, for the same payment", async () => {
    const { server, router, answer } = await leaveDuringPurchase(["pix"]);
    await answer();
    await comeBack(router);
    await buyByPix();
    const keys = server.start.mock.calls.map(([sent]) => sent.key);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  // F11
  it.fails("does not take another section to the page of the provider", async () => {
    const { router, assign, answer } = await leaveDuringPurchase(["paypal"]);
    await answer();
    expect(assign).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/account/lessons");
    await comeBack(router);
    expect(await screen.findByRole("button", { name: "Продолжить" })).toBeVisible();
  });
});

describe("the key of an attempt and the sections", () => {
  it("is still the same after a look at another section", async () => {
    const { server, router } = open();
    server.start.mockImplementationOnce(() =>
      Response.json({ data: { code: "payments_unavailable" } }, { status: 503 }),
    );
    await buy("10 уроков");
    typeEmail();
    pay();
    await dialog().findByText(/Оплата сейчас не отвечает/);
    fireEvent.click(dialog().getByRole("button", { name: "Отмена" }));
    await act(() => router.navigate("/account/lessons"));
    await act(() => router.navigate("/account/payments"));
    await buyByPix();
    const keys = server.start.mock.calls.map(([sent]) => sent.key);
    expect(keys[1]).toBe(keys[0]);
  });
});
