// The profile section: who is signed in and the language of the page (F6).
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openAccount, PROFILE } from "./account-server.ts";

/** Picks a language, whatever the view draws for the choice. */
async function choose(language: string): Promise<void> {
  const direct =
    screen.queryByRole("radio", { name: language }) ?? screen.queryByRole("button", { name: language });
  if (direct) {
    fireEvent.click(direct);
    return;
  }
  fireEvent.click(screen.getByRole("combobox", { name: /Язык/ }));
  fireEvent.click(await screen.findByRole("option", { name: language }));
}

afterEach(() => vi.unstubAllGlobals());

describe("the profile", () => {
  // F6
  it.fails("shows the nick and the login, and changes the language of the page at once", async () => {
    openAccount("/account/settings");
    expect(await screen.findByText(PROFILE.mc_nick)).toBeVisible();
    expect(screen.getByText(PROFILE.username)).toBeVisible();
    expect(screen.getByRole("form", { name: "Смена пароля" })).toBeVisible();

    await choose("Português");

    expect(await screen.findByRole("link", { name: "Perfil" })).toBeVisible();
    expect(screen.getByRole("form", { name: "Alteração de senha" })).toBeVisible();
    expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
  });
});
