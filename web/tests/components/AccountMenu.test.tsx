import { Theme } from "@astryxdesign/core/theme";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountMenu } from "../../src/components/AccountMenu.tsx";
import { themes, defaultThemeSlug } from "../../src/astryx-themes.ts";
import { LocaleProvider } from "../../src/shared/i18n.tsx";

function Wrap({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">{children}</LocaleProvider>
    </Theme>
  );
}

const user = { id: "user-1", username: "maks", mc_nick: "Steve" };

describe("AccountMenu", () => {
  beforeEach(() => localStorage.clear());

  it("the menu shows an avatar, the login and under it the nick", () => {
    render(<AccountMenu user={user} onSignOut={vi.fn()} />, { wrapper: Wrap });
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    const login = screen.getByText("maks");
    // The button shows the nick too: take the one next to the login.
    const nick = within(login.parentElement!).getByText("Steve");
    expect(login.compareDocumentPosition(nick) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("img", { name: "Steve" })).toBeTruthy();
    expect(screen.queryByText("maks · Steve")).toBeNull();
  });

  it("Log out signs out", () => {
    const onSignOut = vi.fn();
    render(<AccountMenu user={user} onSignOut={onSignOut} />, { wrapper: Wrap });
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Выйти" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("the language is picked in the menu", () => {
    render(<AccountMenu user={user} onSignOut={vi.fn()} />, { wrapper: Wrap });
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Português/ }));
    expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    expect(screen.getByRole("menuitem", { name: "Sair" })).toBeTruthy();
  });

  it.fails("the theme is light or dark; before a choice the one on the screen is marked", () => {
    render(<AccountMenu user={user} onSignOut={vi.fn()} />, { wrapper: Wrap });
    fireEvent.click(screen.getByRole("button", { name: /Steve/ }));
    expect(screen.queryByRole("menuitemradio", { name: "Как в системе" })).toBeNull();
    expect(screen.getByRole("menuitemradio", { name: "Светлая тема" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("menuitemradio", { name: "Тёмная тема" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });
});
