import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LoginPage } from "../../../src/features/auth/LoginPage.tsx";
import type { LoginPageProps } from "../../../src/features/auth/LoginPage.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

/** The form shown under this name ("Вход", "Регистрация"). */
const form = (name: string) => screen.getByRole("form", { name });

/** Types into fields of a form by their label. */
function fill(name: string, values: Record<string, string>): void {
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(within(form(name)).getByLabelText(label, { selector: "input" }), { target: { value } });
  }
}

const signInFails = () => vi.fn(async () => ({ ok: false as const, error: "Неверный логин или пароль." }));
const unused = vi.fn(async () => ({ ok: true as const }));

function routesFor(signIn: NonNullable<LoginPageProps["signIn"]>) {
  return [
    { path: "/login", element: <LoginPage signIn={signIn} register={unused} /> },
    { path: "/", element: <p>home</p> },
    { path: "/ide", element: <p>ide</p> },
  ];
}

describe("LoginPage", () => {
  it("reveals a password on request and masks it again after switching forms", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    fireEvent.click(await screen.findByRole("button", { name: "Показать пароли" }));
    expect(screen.getByLabelText("Пароль", { selector: "input" })).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("link", { name: "Регистрация" }));
    expect(await screen.findByLabelText("Код приглашения")).toHaveFocus();
    expect(await screen.findByLabelText("Пароль", { selector: "input" })).toHaveAttribute("type", "password");
  });

  it("is only the window with the form on the water, without a picture beside it", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    await screen.findByRole("form", { name: "Вход" });
    expect(screen.getByRole("main").querySelector('path[fill*="voxel"]')).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Регистрация" }));
    await screen.findByRole("form", { name: "Регистрация" });
    expect(screen.getByRole("main").querySelector('path[fill*="voxel"]')).toBeNull();
  });

  it("says the rules of a new account before any mistake", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login#register" });
    const registration = within(await screen.findByRole("form", { name: "Регистрация" }));
    for (const rule of [
      "Спроси код у учителя",
      "3–32 символа: латинские буквы, цифры, _ . -",
      "Точно как в игре: 3–16 букв, цифр или _",
      "Не меньше 6 символов",
    ]) {
      expect(registration.getByText(rule)).toBeVisible();
    }
  });

  it("one press shows both passwords of a new account", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login#register" });
    await screen.findByRole("form", { name: "Регистрация" });
    fireEvent.click(screen.getAllByRole("button", { name: "Показать пароли" })[0]!);
    expect(screen.getByLabelText("Пароль", { selector: "input" })).toHaveAttribute("type", "text");
    expect(screen.getByLabelText("Пароль ещё раз", { selector: "input" })).toHaveAttribute("type", "text");
  });

  it("keeps both forms light and restores the student's dark theme on return", async () => {
    renderRoutes(routesFor(signInFails()));
    fireEvent.click(await screen.findByRole("button", { name: "Тёмная тема" }));
    fireEvent.click(screen.getByRole("link", { name: "Войти" }));
    await screen.findByRole("form", { name: "Вход" });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.queryByRole("button", { name: /тема/i })).toBeNull();
    expect(screen.getByRole("heading", { name: "С возвращением!" })).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Регистрация" }));
    await screen.findByRole("form", { name: "Регистрация" });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.queryByRole("button", { name: /тема/i })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Atlantic School" }));
    await screen.findByText("home");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("keeps the school mark on the home link and above both account forms", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    const home = await screen.findByRole("link", { name: "Atlantic School" });
    expect(within(home).getByTestId("school-mark")).toBeVisible();
    const main = within(screen.getByRole("main"));
    expect(main.getByTestId("school-mark")).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Регистрация" }));
    await screen.findByRole("form", { name: "Регистрация" });
    expect(main.getByTestId("school-mark")).toBeVisible();
    fireEvent.click(home);
    expect(await screen.findByText("home")).toBeInTheDocument();
  });

  it("shows the login form; the link shows the registration form", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    expect(await screen.findByRole("form", { name: "Вход" })).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Регистрация" })).toBeNull();
    expect(document.title).toBe("Вход — Atlantic School");
    fireEvent.click(screen.getByRole("link", { name: "Регистрация" }));
    expect(await screen.findByRole("form", { name: "Регистрация" })).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Вход" })).toBeNull();
    expect(document.title).toBe("Регистрация — Atlantic School");
  });

  it("empty fields are not sent", async () => {
    const signIn = signInFails();
    renderRoutes(routesFor(signIn), { path: "/login" });
    await screen.findByRole("form", { name: "Вход" });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByText("Введи логин и пароль.")).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("a wrong password shows the server's error", async () => {
    const signIn = signInFails();
    renderRoutes(routesFor(signIn), { path: "/login" });
    await screen.findByRole("form", { name: "Вход" });
    fill("Вход", { Логин: " maks ", Пароль: "x" });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByText("Неверный логин или пароль.")).toBeTruthy();
    expect(signIn).toHaveBeenCalledWith("maks", "x", expect.objectContaining({ signIn: "Войти" }));
  });

  it("signing in opens the next page", async () => {
    const signIn = vi.fn(async () => ({ ok: true as const }));
    const { refresh } = renderRoutes(routesFor(signIn), { path: "/login?next=%2Fide" });
    await screen.findByRole("form", { name: "Вход" });
    refresh.mockResolvedValue(testSession());
    fill("Вход", { Логин: "maks", Пароль: "secret1" });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByText("ide")).toBeTruthy();
  });

  it("a signed-in browser goes straight to the home page", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login", session: testSession() });
    expect(await screen.findByText("home")).toBeTruthy();
  });

  it("in Portuguese with the switcher", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    await screen.findByRole("form", { name: "Вход" });
    fireEvent.click(screen.getByRole("combobox", { name: /Язык/ }));
    fireEvent.click(screen.getByRole("option", { name: "Português" }));
    await waitFor(() => expect(screen.getByRole("form", { name: "Entrar" })).toBeTruthy());
    expect(screen.getByRole("button", { name: "Entrar" })).toBeTruthy();
    expect(document.title).toBe("Entrar — Atlantic School");
  });

  it("a used invite code: the error is shown and the code is sent", async () => {
    const register = vi.fn(async () => ({
      ok: false as const,
      field: "invite_code",
      error: "Код приглашения не подошёл или уже использован.",
    }));
    const signIn = vi.fn();
    renderRoutes([{ path: "/login", element: <LoginPage signIn={signIn} register={register} /> }], {
      path: "/login#register",
    });
    await screen.findByRole("form", { name: "Регистрация" });
    fill("Регистрация", {
      "Код приглашения": " ABC123 ",
      Логин: "maks",
      "Ник в Minecraft": "Steve",
      Пароль: "secret1",
      "Пароль ещё раз": "secret1",
    });
    fireEvent.click(within(form("Регистрация")).getByRole("button", { name: "Зарегистрироваться" }));
    expect(await screen.findByText("Код приглашения не подошёл или уже использован.")).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith(
      { username: "maks", password: "secret1", mc_nick: "Steve", invite_code: "ABC123" },
      expect.anything(),
    );
    expect(
      within(form("Регистрация")).getByRole("button", { name: "Зарегистрироваться" }),
    ).not.toHaveAttribute("aria-disabled", "true");
  });

  it("switching the form keeps next", async () => {
    const register = vi.fn(async () => ({ ok: true as const }));
    const { refresh } = renderRoutes(
      [
        { path: "/login", element: <LoginPage signIn={unused} register={register} /> },
        { path: "/ide", element: <p>ide</p> },
      ],
      { path: "/login?next=%2Fide" },
    );
    await screen.findByRole("form", { name: "Вход" });
    expect(screen.getByRole("link", { name: "Регистрация" })).toHaveAttribute(
      "href",
      "/login?next=%2Fide#register",
    );
    fireEvent.click(screen.getByRole("link", { name: "Регистрация" }));
    await screen.findByRole("form", { name: "Регистрация" });
    expect(screen.getByRole("link", { name: "Войти" })).toHaveAttribute("href", "/login?next=%2Fide#login");
    refresh.mockResolvedValue(testSession());
    fill("Регистрация", {
      Логин: "maks",
      "Ник в Minecraft": "Steve",
      Пароль: "secret1",
      "Пароль ещё раз": "secret1",
    });
    fireEvent.click(within(form("Регистрация")).getByRole("button", { name: "Зарегистрироваться" }));
    expect(await screen.findByText("ide")).toBeTruthy();
  });

  it("switching the form clears the error", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    await screen.findByRole("form", { name: "Вход" });
    fill("Вход", { Логин: "maks" });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByText("Введи логин и пароль.")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Регистрация" }));
    await screen.findByRole("form", { name: "Регистрация" });
    expect(screen.queryByText("Введи логин и пароль.")).toBeNull();
    expect(within(form("Регистрация")).getByLabelText("Логин")).toHaveValue("");
  });

  it("an error without a field is announced as an alert", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    await screen.findByRole("form", { name: "Вход" });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));
    // Astryx keeps its own live region in the document, so several alerts may exist.
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((alert) => alert.textContent?.includes("Введи логин и пароль."))).toBe(true);
  });

  it("the error is dropped when the language changes and does not come back", async () => {
    renderRoutes(routesFor(signInFails()), { path: "/login" });
    await screen.findByRole("form", { name: "Вход" });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByText("Введи логин и пароль.")).toBeTruthy();
    fireEvent.click(screen.getByRole("combobox", { name: /Язык/ }));
    fireEvent.click(screen.getByRole("option", { name: "Português" }));
    await screen.findByRole("form", { name: "Entrar" });
    fireEvent.click(screen.getByRole("combobox", { name: /Idioma/ }));
    fireEvent.click(screen.getByRole("option", { name: "Русский" }));
    await screen.findByRole("form", { name: "Вход" });
    expect(screen.queryByText("Введи логин и пароль.")).toBeNull();
  });

  it("an empty invite code is left out of the request", async () => {
    const register = vi.fn<(body: unknown) => Promise<{ ok: true }>>(async () => ({ ok: true as const }));
    renderRoutes([{ path: "/login", element: <LoginPage signIn={unused} register={register} /> }], {
      path: "/login#register",
    });
    await screen.findByRole("form", { name: "Регистрация" });
    fill("Регистрация", {
      "Код приглашения": "   ",
      Логин: "Maks",
      "Ник в Minecraft": "Steve",
      Пароль: "secret1",
      "Пароль ещё раз": "secret1",
    });
    fireEvent.click(within(form("Регистрация")).getByRole("button", { name: "Зарегистрироваться" }));
    await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
    expect(register.mock.calls[0]![0]).toEqual({ username: "Maks", password: "secret1", mc_nick: "Steve" });
  });

  it("hides the invite code when the server registers without one", async () => {
    const register = vi.fn<(body: unknown) => Promise<{ ok: true }>>(async () => ({ ok: true as const }));
    renderRoutes(
      [
        {
          path: "/login",
          element: <LoginPage signIn={unused} register={register} inviteRequired={async () => false} />,
        },
      ],
      { path: "/login#register" },
    );
    await screen.findByRole("form", { name: "Регистрация" });
    await waitFor(() => expect(within(form("Регистрация")).queryByLabelText("Код приглашения")).toBeNull());
    fill("Регистрация", {
      Логин: "maks",
      "Ник в Minecraft": "Steve",
      Пароль: "secret1",
      "Пароль ещё раз": "secret1",
    });
    fireEvent.click(within(form("Регистрация")).getByRole("button", { name: "Зарегистрироваться" }));
    await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
    expect(register.mock.calls[0]![0]).toEqual({ username: "maks", password: "secret1", mc_nick: "Steve" });
  });

  it("keeps the invite code when the server needs one", async () => {
    const inviteRequired = vi.fn(async () => true);
    renderRoutes(
      [
        {
          path: "/login",
          element: <LoginPage signIn={unused} register={unused} inviteRequired={inviteRequired} />,
        },
      ],
      { path: "/login#register" },
    );
    await screen.findByRole("form", { name: "Регистрация" });
    await waitFor(() => expect(inviteRequired).toHaveBeenCalled());
    expect(within(form("Регистрация")).getByLabelText("Код приглашения")).toBeTruthy();
    expect(screen.queryByText(/Максим/)).toBeNull();
  });

  it("shows the invite code again when the server asks for it after all", async () => {
    const register = vi.fn(async () => ({
      ok: false as const,
      field: "invite_code",
      error: "Код приглашения не подошёл или уже использован.",
    }));
    renderRoutes(
      [
        {
          path: "/login",
          element: <LoginPage signIn={unused} register={register} inviteRequired={async () => false} />,
        },
      ],
      { path: "/login#register" },
    );
    await screen.findByRole("form", { name: "Регистрация" });
    await waitFor(() => expect(within(form("Регистрация")).queryByLabelText("Код приглашения")).toBeNull());
    fill("Регистрация", {
      Логин: "maks",
      "Ник в Minecraft": "Steve",
      Пароль: "secret1",
      "Пароль ещё раз": "secret1",
    });
    fireEvent.click(within(form("Регистрация")).getByRole("button", { name: "Зарегистрироваться" }));
    expect(await within(form("Регистрация")).findByLabelText("Код приглашения")).toBeTruthy();
  });
});
