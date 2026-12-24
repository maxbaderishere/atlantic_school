// The profile: one page with the avatar, "about me" and the data to sign in with, each edited in place.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openAccount, PROFILE } from "./account-server.ts";
import type { AccountOptions } from "./account-server.ts";

const ABOUT = { birth_date: "2015-03-14", gender: "boy" } as const;
const PAGE = "/account/profile";

const main = () => within(screen.getByRole("main"));
const button = (name: string) => main().getByRole("button", { name });
const press = async (name: string) => fireEvent.click(await main().findByRole("button", { name }));
const type = (label: string, value: string) =>
  fireEvent.change(main().getByLabelText(label, { selector: "input" }), { target: { value } });
/** Opens the profile and waits until the visitor is known. */
async function openProfile(options?: AccountOptions) {
  const page = openAccount(PAGE, options);
  await screen.findByRole("main");
  return page;
}
/** What the page sent to `path`, without the requests that only read. */
const sent = ({ asked }: ReturnType<typeof openAccount>, path: string) =>
  asked(path)
    .filter(([, init]) => init?.method && init.method !== "GET")
    .map(([, init]) => [init!.method, JSON.parse(init!.body as string) as unknown]);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 24, 12, 0) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the way to the profile", () => {
  it("is in the side menu and in the account menu, and marks the open page", async () => {
    openAccount(PAGE);
    const item = await screen.findByRole("link", { name: "Профиль" });
    expect(item).toHaveAttribute("href", PAGE);
    expect(item).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Настройки" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Steve" }));
    expect(await screen.findByRole("menuitem", { name: "Профиль" })).toHaveAttribute("href", PAGE);
  });

  it("leads there from the old addresses of the account", async () => {
    for (const old of ["/account", "/account/settings", "/account/anything"]) {
      const { router, unmount } = openAccount(old);
      expect(await screen.findByRole("heading", { level: 1, name: "Профиль" })).toBeVisible();
      await waitFor(() => expect(router.state.location.pathname).toBe(PAGE));
      unmount();
    }
  });

  it("gives every page of the account its own title and no second menu", async () => {
    for (const [path, title] of [
      ["/account/lessons", "Расписание"],
      ["/account/progress", "Все курсы"],
      ["/account/payments", "Баланс"],
    ] as const) {
      const { unmount } = openAccount(path);
      expect(await screen.findByRole("heading", { level: 1, name: title })).toBeVisible();
      await waitFor(() => expect(document.title).toBe(`${title} — Atlantic School`));
      expect(main().queryByRole("navigation")).toBeNull();
      unmount();
    }
  });
});

describe("the profile", () => {
  it("shows who the student is, without the language, the theme or hobbies", async () => {
    await openProfile({ profile: { ...ABOUT, email: "mother@example.com" } });
    expect(await main().findByRole("heading", { level: 2, name: PROFILE.name })).toBeVisible();
    for (const shown of [
      "Ученик",
      PROFILE.mc_nick,
      "14 марта 2015, 11 лет",
      "Мужской",
      "mother@example.com",
      PROFILE.username,
    ]) {
      expect(main().getByText(shown)).toBeVisible();
    }
    for (const title of ["Обо мне", "Данные для входа"]) {
      expect(main().getByRole("heading", { level: 2, name: title })).toBeVisible();
    }
    expect(main().queryByText(/Увлечения|Язык|Тема|Комментарий/)).toBeNull();
  });

  it("is in Portuguese too", async () => {
    await openProfile({ locale: "pt-br", profile: { ...ABOUT, gender: "girl" } });
    expect(await main().findByText("14 de março de 2015, 11 anos")).toBeVisible();
    expect(main().getByText("Feminino")).toBeVisible();
    expect(main().getByRole("heading", { level: 2, name: "Dados de acesso" })).toBeVisible();
  });

  it("offers to try again when it cannot be loaded", async () => {
    const { server } = await openProfile({ down: ["/api/auth/me"] });
    await main().findByRole("button", { name: "Попробовать ещё раз" });
    server.down.clear();
    await press("Попробовать ещё раз");
    expect(await main().findByText(PROFILE.mc_nick)).toBeVisible();
  });

  it("changes the avatar with one click, here and in the header", async () => {
    const page = await openProfile();
    await press("Лисёнок");
    await waitFor(() => expect(button("Лисёнок")).toHaveAttribute("aria-pressed", "true"));
    expect(sent(page, "/api/auth/avatar")).toEqual([["PUT", { avatar: "fox" }]]);
    const picture = main().getByRole("img", { name: "Лисёнок" }).getAttribute("src");
    const header = screen.getByRole("button", { name: "Steve" });
    await waitFor(() => expect(header.querySelector("img")).toHaveAttribute("src", picture));
  });

  it("keeps the old avatar when the new one was not saved", async () => {
    await openProfile({ down: ["/api/auth/avatar"] });
    await press("Лисёнок");
    expect(await main().findByText(/Не удалось сохранить аватарку/)).toBeVisible();
    expect(button("Ученик")).toHaveAttribute("aria-pressed", "true");
    expect(button("Лисёнок")).toHaveAttribute("aria-pressed", "false");
  });
});

describe("about me", () => {
  it("a parent fills in the name, the date of birth and the gender", async () => {
    const page = await openProfile({ profile: { name: null } });
    expect(await main().findByRole("heading", { level: 2, name: PROFILE.mc_nick })).toBeVisible();
    await press("Заполнить «Обо мне»");
    type("Имя и фамилия", " Саша Иванова ");
    type("Дата рождения", "2017-02-03");
    fireEvent.click(main().getByRole("radio", { name: "Женский" }));
    fireEvent.click(button("Сохранить"));

    expect(await main().findByText("3 февраля 2017, 9 лет")).toBeVisible();
    expect(main().getByRole("heading", { level: 2, name: "Саша Иванова" })).toBeVisible();
    expect(main().getByText("Женский")).toBeVisible();
    expect(sent(page, "/api/auth/me")).toEqual([
      ["PATCH", { name: "Саша Иванова", birth_date: "2017-02-03", gender: "girl" }],
    ]);
    await waitFor(() => expect(button("Изменить «Обо мне»")).toHaveFocus());
  });

  it("clears what the family does not want to tell any more", async () => {
    const page = await openProfile({ profile: ABOUT });
    await press("Изменить «Обо мне»");
    type("Дата рождения", "");
    fireEvent.click(main().getByRole("radio", { name: "Не указан" }));
    fireEvent.click(button("Сохранить"));
    await waitFor(() => expect(main().queryByRole("radio")).toBeNull());
    expect(main().getByText("Не указан")).toBeVisible();
    expect(sent(page, "/api/auth/me")).toEqual([
      ["PATCH", { name: PROFILE.name, birth_date: null, gender: null }],
    ]);
  });

  it("Cancel leaves everything as it was", async () => {
    const page = await openProfile({ profile: ABOUT });
    await press("Изменить «Обо мне»");
    type("Имя и фамилия", "Другое имя");
    fireEvent.click(button("Отмена"));
    expect(await main().findByRole("heading", { level: 2, name: PROFILE.name })).toBeVisible();
    expect(main().queryByText("Другое имя")).toBeNull();
    expect(sent(page, "/api/auth/me")).toEqual([]);
  });

  it("keeps what was typed when saving failed", async () => {
    const { server } = await openProfile();
    await press("Заполнить «Обо мне»");
    type("Имя и фамилия", "Саша");
    server.down.add("/api/auth/me");
    fireEvent.click(button("Сохранить"));
    expect(await main().findByText("Не сохранилось. Попробуй ещё раз.")).toBeVisible();
    expect(main().getByLabelText("Имя и фамилия", { selector: "input" })).toHaveValue("Саша");
  });

  it("asks a teacher for the name only", async () => {
    await openProfile({ role: "teacher" });
    await press("Изменить «Обо мне»");
    expect(main().getByLabelText("Имя и фамилия", { selector: "input" })).toBeVisible();
    expect(main().queryByText("Дата рождения")).toBeNull();
    expect(main().queryByRole("radio")).toBeNull();
  });
});

describe("the data to sign in with", () => {
  it("changes the login, here and in the account menu", async () => {
    const page = await openProfile();
    await press("Изменить логин");
    type("Новый логин", " Maks.Lego ");
    type("Текущий пароль", "old password");
    fireEvent.click(button("Сохранить логин"));

    expect(await main().findByText("Логин изменён")).toBeVisible();
    expect(main().getByText("maks.lego")).toBeVisible();
    expect(sent(page, "/api/auth/username")).toEqual([
      ["PUT", { current_password: "old password", username: "maks.lego" }],
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Steve" }));
    await waitFor(() => expect(screen.getAllByText("maks.lego")).toHaveLength(2));
  });

  it("says that a login is taken, and does not send a wrong one", async () => {
    const page = await openProfile({ takenLogin: "anna" });
    await press("Изменить логин");
    type("Текущий пароль", "old password");
    type("Новый логин", "аня");
    fireEvent.click(button("Сохранить логин"));
    expect(sent(page, "/api/auth/username")).toEqual([]);

    type("Новый логин", "anna");
    fireEvent.click(button("Сохранить логин"));
    expect(await main().findByText("Такой логин уже занят.")).toBeVisible();
    expect(main().getByLabelText("Новый логин", { selector: "input" })).toHaveValue("anna");
  });

  it("adds an email where there is none", async () => {
    const page = await openProfile();
    await press("Добавить почту");
    type("Текущий пароль", "old password");
    type("Новая почта", "mother");
    fireEvent.click(button("Сохранить почту"));
    expect(await main().findByText(/Напиши адрес целиком/)).toBeVisible();
    expect(sent(page, "/api/auth/email")).toEqual([]);

    type("Новая почта", "mother@example.com");
    fireEvent.click(button("Сохранить почту"));
    expect(await main().findByText("Почта сохранена")).toBeVisible();
    expect(main().getByText("mother@example.com")).toBeVisible();
    expect(button("Изменить почту")).toHaveFocus();
  });

  it("changes the password and stays signed in", async () => {
    const page = await openProfile();
    await press("Изменить пароль");
    expect(main().getByLabelText("Новый пароль", { selector: "input" })).toHaveAttribute("type", "password");
    fireEvent.click(main().getAllByRole("button", { name: "Показать пароли" })[0]!);
    for (const label of ["Новый пароль", "Текущий пароль"]) {
      expect(main().getByLabelText(label, { selector: "input" })).toHaveAttribute("type", "text");
    }
    type("Новый пароль", "short");
    type("Текущий пароль", "old password");
    fireEvent.click(button("Сохранить пароль"));
    expect(sent(page, "/api/auth/password")).toEqual([]);

    type("Новый пароль", "new password");
    fireEvent.click(button("Сохранить пароль"));
    expect(await main().findByText("Пароль изменён")).toBeVisible();
    expect(sent(page, "/api/auth/password")).toEqual([
      ["POST", { current_password: "old password", new_password: "new password" }],
    ]);
    expect(page.session.accessToken).toBe("token-2");
  });

  it("explains a missing and a wrong current password, and too many attempts", async () => {
    const { server } = await openProfile();
    await press("Изменить пароль");
    type("Новый пароль", "new password");
    fireEvent.click(button("Сохранить пароль"));
    expect(await main().findByText("Введи текущий пароль.")).toBeVisible();

    type("Текущий пароль", "not mine");
    fireEvent.click(button("Сохранить пароль"));
    expect(await main().findByText(/Пароль не подошёл/)).toBeVisible();

    server.locked = true;
    fireEvent.click(button("Сохранить пароль"));
    expect(await main().findByText("Слишком много попыток. Попробуй через 2 мин.")).toBeVisible();
  });

  it("opens one form at a time", async () => {
    await openProfile();
    await press("Изменить логин");
    await press("Изменить пароль");
    expect(main().queryByLabelText("Новый логин", { selector: "input" })).toBeNull();
    expect(main().getByLabelText("Новый пароль", { selector: "input" })).toHaveFocus();
  });
});
