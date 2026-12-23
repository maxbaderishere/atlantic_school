import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ADMIN, ANYA, BORIS, CLARA, NAMELESS, SLEEPY, fakePanelServer, person } from "./fake-panel-server.ts";
import type { Person } from "./fake-panel-server.ts";
import { renderPanel } from "./render-panel.tsx";

const VERA = person(14, { name: "Вера Свободная", username: "vera", mc_nick: "VeraMC" });
const PEOPLE = [ADMIN, BORIS, CLARA, ANYA, NAMELESS, SLEEPY, VERA];
// Clara teaches Minecraft and has 2 planned lessons; Anya is in Minecraft; Boris and Vera hold nothing
const GROUPS: [number, string, number, number[]][] = [[8, "Minecraft", 3, [10, 12]]];

const server = (people: Person[] = PEOPLE) => fakePanelServer({ people, groups: GROUPS, lessons: { 3: 2 } });

/** The error banner; Astryx has an empty live region with the same role, hence the text to look for. */
const alertWith = async (match: RegExp): Promise<HTMLElement> => {
  const found = await screen.findByText(match);
  return found.closest<HTMLElement>("[role=alert]")!;
};

const row = (login: RegExp): Promise<HTMLElement> => screen.findByRole("row", { name: login });

describe("people", () => {
  it("lists name, login, nick and role; the nick stands in for a missing name", async () => {
    renderPanel("/teacher/people", server());
    const boris = await row(/\bboris\b/);
    expect(within(boris).getByText("Борис Учителев")).toBeTruthy();
    expect(within(boris).getByText("BorisMC")).toBeTruthy();
    expect(within(boris).getByText("Учитель")).toBeTruthy();
    expect(within(await row(/\bvera\b/)).getByText("Ученик")).toBeTruthy();
    // Name and nick columns both show it
    expect(within(await row(/\bclara\b/)).getAllByText("ClaraMC")).toHaveLength(2);
  });

  it("marks a disabled person", async () => {
    renderPanel("/teacher/people", server());
    expect(within(await row(/\bsonya\b/)).getByText("Отключён")).toBeTruthy();
    expect(within(await row(/\bvera\b/)).queryByText("Отключён")).toBeNull();
  });

  it("an admin's row has no role switch", async () => {
    renderPanel("/teacher/people", server());
    const ada = await row(/\bada\b/);
    expect(within(ada).getByText("Администратор")).toBeTruthy();
    expect(within(ada).queryByRole("switch")).toBeNull();
    expect(within(await row(/\bvera\b/)).getByRole("switch")).toBeTruthy();
  });

  it("sets a name", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    fireEvent.click(await screen.findByRole("button", { name: "Изменить имя: Аня Ученикова" }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText("Имя");
    expect(input).toHaveValue("Аня Ученикова");
    fireEvent.change(input, { target: { value: "Анна Новая" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    await waitFor(() => expect(api.callsTo("PATCH", "/api/people/10")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/people/10")[0]?.body).toEqual({ name: "Анна Новая" });
    expect(within(await row(/\banya\b/)).getByText("Анна Новая")).toBeTruthy();
  });

  it("clears a name: an empty field sends null and the nick comes back", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    fireEvent.click(await screen.findByRole("button", { name: "Изменить имя: Борис Учителев" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Имя"), { target: { value: "   " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    await waitFor(() => expect(api.callsTo("PATCH", "/api/people/2")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/people/2")[0]?.body).toEqual({ name: null });
    expect(within(await row(/\bboris\b/)).getAllByText("BorisMC")).toHaveLength(2);
  });

  it("makes a teacher and unmakes one", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    const vera = await row(/\bvera\b/);
    const toggle = within(vera).getByRole("switch", { name: "Учитель: Вера Свободная" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(api.callsTo("PATCH", "/api/people/14")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/people/14")[0]?.body).toEqual({ role: "teacher" });
    await waitFor(() => expect(within(vera).getByText("Учитель")).toBeTruthy());
    expect(within(vera).getByRole("switch")).toBeChecked();

    const boris = await row(/\bboris\b/);
    fireEvent.click(within(boris).getByRole("switch", { name: "Учитель: Борис Учителев" }));
    await waitFor(() => expect(within(boris).getByText("Ученик")).toBeTruthy());
    expect(api.callsTo("PATCH", "/api/people/2")[0]?.body).toEqual({ role: "student" });
  });

  it("role_in_use names the groups and the number of lessons, and the role stays", async () => {
    renderPanel("/teacher/people", server());
    const clara = await row(/\bclara\b/);
    fireEvent.click(within(clara).getByRole("switch", { name: "Учитель: ClaraMC" }));
    const alert = await alertWith(/Нельзя/);
    expect(alert.textContent).toContain("Нельзя снять роль учителя");
    expect(alert.textContent).toContain("Группы: Minecraft.");
    expect(alert.textContent).toContain("Запланированных уроков: 2.");
    expect(within(clara).getByRole("switch")).toBeChecked();
    expect(within(clara).getByText("Учитель")).toBeTruthy();
  });

  it("a student in groups cannot become a teacher: the groups are named", async () => {
    renderPanel("/teacher/people", server());
    fireEvent.click(within(await row(/\banya\b/)).getByRole("switch", { name: "Учитель: Аня Ученикова" }));
    const alert = await alertWith(/Нельзя/);
    expect(alert.textContent).toContain("учителем");
    expect(alert.textContent).toContain("Группы: Minecraft.");
    expect(alert.textContent).not.toContain("уроков");
  });

  it("a failed change says so in words, not in the server's English", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    const vera = await row(/\bvera\b/);
    api.failWith = 500;
    fireEvent.click(within(vera).getByRole("switch", { name: "Учитель: Вера Свободная" }));
    expect(await screen.findByText("Ошибка сервера (HTTP 500).")).toBeTruthy();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
    expect(within(vera).getByRole("switch")).not.toBeChecked();
  });

  it("finds people by name, login or nick", async () => {
    renderPanel("/teacher/people", server());
    await row(/\bvera\b/);
    fireEvent.change(screen.getByPlaceholderText("Поиск по имени, логину и нику"), {
      target: { value: "CLARA" },
    });
    expect(screen.queryByRole("row", { name: /\bvera\b/ })).toBeNull();
    expect(screen.getByRole("row", { name: /\bclara\b/ })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Поиск по имени, логину и нику"), {
      target: { value: "нет такого" },
    });
    expect(await screen.findByText("Никого не найдено.")).toBeTruthy();
  });

  it("shows names as plain text, never as markup", async () => {
    const evil: Person = { ...VERA, name: '<img src=x onerror="alert(1)">' };
    renderPanel("/teacher/people", server([ADMIN, evil]));
    const vera = await row(/\bvera\b/);
    expect(vera.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(document.querySelector("img[src='x']")).toBeNull();
  });

  it("shows a loading state, then the table", async () => {
    const api = server();
    const release = api.hold();
    renderPanel("/teacher/people", api);
    expect(await screen.findByText("Загрузка…")).toBeTruthy();
    release();
    expect(await row(/\bvera\b/)).toBeTruthy();
  });

  it("a failed request says so and 'try again' loads it", async () => {
    const api = server();
    api.failWith = 503;
    renderPanel("/teacher/people", api);
    expect(await screen.findByText("Не удалось загрузить список.")).toBeTruthy();
    api.failWith = null;
    fireEvent.click(screen.getByRole("button", { name: "Попробовать ещё раз" }));
    expect(await row(/\bvera\b/)).toBeTruthy();
  });
});

// Lesson balances (group B): only students have one, and the admin credits lessons here.

const UNCOUNTED = { ...VERA, balance_tracked: false };

const balanceServer = (balances: Parameters<typeof fakePanelServer>[0]["balances"] = {}) =>
  fakePanelServer({
    people: [ADMIN, { ...BORIS, balance_tracked: false }, ANYA, balances[14] ? VERA : UNCOUNTED],
    balances,
  });

async function openBalance(name = "Баланс уроков: Вера Свободная"): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name }));
  const dialog = await screen.findByRole("dialog");
  // Lessons are credited to a balance the admin sees
  await within(dialog).findAllByText(/^(Баланс не ведётся|Saldo não acompanhado|\S+ (уроки|em grupo): .+)$/);
  return dialog;
}

function pickKind(dialog: HTMLElement, label: RegExp, option: string): void {
  fireEvent.click(within(dialog).getByRole("combobox", { name: label }));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

function type(dialog: HTMLElement, label: string, value: string): void {
  const input = within(dialog).getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

const valueOf = (dialog: HTMLElement, label: string): string =>
  within(dialog).getByLabelText<HTMLInputElement>(label).value;

const record = (dialog: HTMLElement, label = "Записать"): void => {
  fireEvent.click(within(dialog).getByRole("button", { name: label }));
};

describe("lesson balances of people", () => {
  it("marks a student whose lessons are not counted and offers a balance to students only", async () => {
    renderPanel("/teacher/people", balanceServer());
    const vera = await row(/\bvera\b/);
    expect(within(vera).getByText("Баланс не ведётся")).toBeTruthy();
    expect(within(vera).getByRole("button", { name: "Баланс уроков: Вера Свободная" })).toBeTruthy();
    expect(within(await row(/\banya\b/)).queryByText("Баланс не ведётся")).toBeNull();
    for (const login of [/\bboris\b/, /\bada\b/]) {
      const staff = await row(login);
      expect(within(staff).queryByText("Баланс не ведётся")).toBeNull();
      expect(within(staff).queryByRole("button", { name: /Баланс уроков/ })).toBeNull();
    }
  });

  it("the admin credits lessons: the dialog stays with the new balance and an empty form", async () => {
    const api = balanceServer();
    renderPanel("/teacher/people", api);
    const dialog = await openBalance();
    expect(await within(dialog).findByText("Баланс не ведётся")).toBeTruthy();
    expect(within(dialog).getByText(/увидит/)).toBeTruthy();
    pickKind(dialog, /^Вид уроков/, "Групповые");
    type(dialog, "Сколько уроков", "8");
    type(dialog, "Комментарий", "Оплата Pix за декабрь");
    record(dialog);

    expect(await within(dialog).findByText("Групповые уроки: осталось 8")).toBeTruthy();
    expect(api.callsTo("POST", "/api/people/14/balance").map((call) => call.body)).toEqual([
      { lesson_kind: "group", amount: 8, comment: "Оплата Pix за декабрь" },
    ]);
    expect(within(dialog).getByText("Записано.").closest("[role=status]")).not.toBeNull();
    expect(valueOf(dialog, "Сколько уроков")).toBe("");
    expect(valueOf(dialog, "Комментарий")).toBe("");
    expect(screen.getByRole("dialog")).toBe(dialog);
    await waitFor(() => expect(screen.queryByText("Баланс не ведётся")).toBeNull());
  });

  it("shows what is left, a debt in words, and takes lessons away with a minus", async () => {
    const api = balanceServer({ 14: { group: -1, individual: 5 } });
    renderPanel("/teacher/people", api);
    const dialog = await openBalance();
    expect(await within(dialog).findByText("Групповые уроки: 1 урок пока не оплачен")).toBeTruthy();
    expect(within(dialog).getByText("Индивидуальные уроки: осталось 5")).toBeTruthy();
    pickKind(dialog, /^Вид уроков/, "Индивидуальные");
    type(dialog, "Сколько уроков", "-4");
    type(dialog, "Комментарий", "Ошибка в начислении");
    record(dialog);

    expect(await within(dialog).findByText("Индивидуальные уроки: остался 1")).toBeTruthy();
    expect(api.callsTo("POST", "/api/people/14/balance")[0]?.body).toEqual({
      lesson_kind: "individual",
      amount: -4,
      comment: "Ошибка в начислении",
    });
  });

  it("does not send an empty comment, zero, a fraction or more than 200 lessons", async () => {
    for (const [amount, comment] of [
      ["8", ""],
      ["8", "   "],
      ["0", "Подарок"],
      ["1.5", "Подарок"],
      ["201", "Подарок"],
      ["-201", "Подарок"],
    ] as const) {
      const api = balanceServer();
      const { unmount } = renderPanel("/teacher/people", api);
      const dialog = await openBalance();
      pickKind(dialog, /^Вид уроков/, "Групповые");
      type(dialog, "Сколько уроков", amount);
      type(dialog, "Комментарий", comment);
      record(dialog);
      await waitFor(() =>
        expect(
          within(dialog)
            .getAllByRole("alert")
            .map((alert) => alert.textContent)
            .join("")
            .trim(),
        ).not.toBe(""),
      );
      expect(api.callsTo("POST", "/api/people/14/balance")).toHaveLength(0);
      unmount();
    }
  });

  it("a double click records the lessons once", async () => {
    const api = balanceServer();
    renderPanel("/teacher/people", api);
    const dialog = await openBalance();
    pickKind(dialog, /^Вид уроков/, "Групповые");
    type(dialog, "Сколько уроков", "2");
    type(dialog, "Комментарий", "Оплата");
    const release = api.hold();
    record(dialog);
    record(dialog);
    await waitFor(() => expect(api.callsTo("POST", "/api/people/14/balance")).toHaveLength(1));
    release();
    expect(await within(dialog).findByText("Записано.")).toBeTruthy();
    expect(api.callsTo("POST", "/api/people/14/balance")).toHaveLength(1);
    expect(within(dialog).getByText("Групповые уроки: осталось 2")).toBeTruthy();
  });

  it("shows the real balance when the answer to a record is lost", async () => {
    const api = balanceServer();
    const apply = api.adjustBalance.bind(api);
    api.adjustBalance = (id, body) => {
      apply(id, body);
      throw new TypeError("Failed to fetch");
    };
    renderPanel("/teacher/people", api);
    const dialog = await openBalance();
    pickKind(dialog, /^Вид уроков/, "Групповые");
    type(dialog, "Сколько уроков", "8");
    type(dialog, "Комментарий", "Оплата");
    record(dialog);

    // The lessons are there already: the admin must see that before pressing again
    expect(await within(dialog).findByText("Групповые уроки: осталось 8")).toBeTruthy();
    expect(within(dialog).getByText("Нет связи с сервером.")).toBeTruthy();
    expect(within(dialog).queryByText("Записано.")).toBeNull();
    await waitFor(() => expect(screen.queryByText("Баланс не ведётся")).toBeNull());
  });

  it.fails("does not credit again until the balance is seen when the connection is gone", async () => {
    const api = balanceServer({ 14: { group: 3 } });
    let offline = false;
    const [apply, read] = [api.adjustBalance.bind(api), api.balanceOf.bind(api)];
    api.balanceOf = (id) => {
      if (offline) {
        throw new TypeError("Failed to fetch");
      }
      return read(id);
    };
    api.adjustBalance = (id, body) => {
      apply(id, body);
      offline = true;
      throw new TypeError("Failed to fetch");
    };
    renderPanel("/teacher/people", api);
    const dialog = await openBalance();
    pickKind(dialog, /^Вид уроков/, "Групповые");
    type(dialog, "Сколько уроков", "8");
    type(dialog, "Комментарий", "Оплата");
    record(dialog);

    expect(
      await within(dialog).findByText(
        "Уроки могли записаться. Если нажать «Записать» ещё раз, ничего не меняя, они не запишутся дважды.",
      ),
    ).toBeTruthy();
    const retry = await within(dialog).findByRole("button", { name: "Попробовать ещё раз" });
    expect(within(dialog).queryByText("Групповые уроки: осталось 3")).toBeNull();
    record(dialog);
    expect(api.callsTo("POST", "/api/people/14/balance")).toHaveLength(1);

    offline = false;
    fireEvent.click(retry);
    expect(await within(dialog).findByText("Групповые уроки: осталось 11")).toBeTruthy();
    expect(api.callsTo("POST", "/api/people/14/balance")).toHaveLength(1);
  });

  /** The Idempotency-Key of every record of the lessons, in the order sent. */
  function keysOf(api: ReturnType<typeof balanceServer>): (string | null)[] {
    const keys: (string | null)[] = [];
    const handle = api.handle.bind(api);
    api.handle = (input, init) => {
      if (init.method === "POST" && input.endsWith("/balance")) {
        keys.push(new Headers(init.headers).get("Idempotency-Key"));
      }
      return handle(input, init);
    };
    return keys;
  }

  it.fails(
    "repeats a record that got no answer with the same key, a changed one with a new key",
    async () => {
      const api = balanceServer({ 14: { group: 3 } });
      const keys = keysOf(api);
      renderPanel("/teacher/people", api);
      const dialog = await openBalance();
      const send = async (count: number): Promise<void> => {
        await waitFor(() =>
          expect(within(dialog).getByRole("button", { name: "Записать" })).not.toHaveAttribute("aria-busy"),
        );
        record(dialog);
        await waitFor(() => expect(keys).toHaveLength(count));
        await within(dialog).findByText("Нет связи с сервером.");
        await within(dialog).findByText("Групповые уроки: осталось 3");
      };
      api.adjustBalance = () => {
        throw new TypeError("Failed to fetch");
      };
      pickKind(dialog, /^Вид уроков/, "Групповые");
      type(dialog, "Сколько уроков", "8");
      type(dialog, "Комментарий", "Оплата");
      await send(1);
      await send(2);
      type(dialog, "Сколько уроков", "9");
      await send(3);
      type(dialog, "Комментарий", "Оплата Pix");
      await send(4);
      pickKind(dialog, /^Вид уроков/, "Индивидуальные");
      await send(5);

      expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
      expect(keys[1]).toBe(keys[0]);
      expect(new Set(keys.slice(1)).size).toBe(4);
    },
  );

  it.fails("the same lessons recorded once more after a success get a new key", async () => {
    const api = balanceServer({ 14: { group: 3 } });
    const keys = keysOf(api);
    renderPanel("/teacher/people", api);
    const dialog = await openBalance();
    for (const total of [5, 7]) {
      type(dialog, "Сколько уроков", "2");
      type(dialog, "Комментарий", "Оплата");
      record(dialog);
      await within(dialog).findByText(`Групповые уроки: осталось ${total}`);
      await within(dialog).findByText("Записано.");
    }
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBeTruthy();
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("credits lessons in Portuguese", async () => {
    const api = balanceServer();
    renderPanel("/teacher/people", api, { locale: "pt-br" });
    expect(within(await row(/\bvera\b/)).getByText("Saldo não acompanhado")).toBeTruthy();
    const dialog = await openBalance("Saldo de aulas: Вера Свободная");
    pickKind(dialog, /^Tipo de aula/, "Em grupo");
    type(dialog, "Quantas aulas", "8");
    type(dialog, "Comentário", "Pix de dezembro");
    record(dialog, "Registrar");
    expect(await within(dialog).findByText("Registrado.")).toBeTruthy();
    expect(within(dialog).getByText("Aulas em grupo: restam 8")).toBeTruthy();
  });
});
