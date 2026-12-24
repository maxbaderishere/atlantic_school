import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UI_TEXT } from "../../../src/core/shared/ui-text.ts";
import { fakePanelServer, person } from "./fake-panel-server.ts";
import { renderPanel } from "./render-panel.tsx";

// Latin names only: any Cyrillic left on the screen is a text that was not translated
const ADMIN = person(1, { name: "Ada Admin", username: "ada", mc_nick: "AdaMC", role: "admin" });
const TEACHER = person(2, { name: "Bruno Teacher", username: "bruno", mc_nick: "BrunoMC", role: "teacher" });
const STUDENT = person(10, { name: "Ana Student", username: "ana", mc_nick: "AnaMC" });
const SLEEPY = person(13, { name: "Sol Sleepy", username: "sol", mc_nick: "SolMC", is_active: false });

const server = () =>
  fakePanelServer({
    people: [ADMIN, TEACHER, STUDENT, SLEEPY],
    groups: [[7, "Python-1", 2, [10]]],
    lessons: { 2: 1 },
  });

function expectNoMissingTexts(): void {
  // The language menus name the languages in their own words
  const shown = (document.body.textContent ?? "").replaceAll("Русский", "");
  expect(shown).not.toMatch(/[А-Яа-яЁё]/);
  expect(shown).not.toMatch(/\{\w+\}|undefined/);
}

describe("the panel in Portuguese", () => {
  it("the frame and the tabs", async () => {
    renderPanel("/teacher", server(), { locale: "pt-br" });
    const tabs = within(await screen.findByRole("navigation", { name: "Painel do professor" }));
    expect(tabs.getByRole("link", { name: "Agenda" })).toBeTruthy();
    expect(tabs.getByRole("link", { name: "Grupos" })).toBeTruthy();
    expect(tabs.getByRole("link", { name: "Pessoas" })).toBeTruthy();
    expectNoMissingTexts();
  });

  it("groups, the form and the confirmation", async () => {
    renderPanel("/teacher/groups", server(), { locale: "pt-br" });
    expect(await screen.findByRole("row", { name: /Python-1/ })).toBeTruthy();
    expectNoMissingTexts();
    fireEvent.click(screen.getByRole("button", { name: "Novo grupo" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Salvar/ }));
    expect(await within(dialog).findByText(/nome e o professor/i)).toBeTruthy();
    expectNoMissingTexts();
  });

  it("people, a role in use and a failure", async () => {
    const api = server();
    renderPanel("/teacher/people", api, { locale: "pt-br" });
    const bruno = await screen.findByRole("row", { name: /\bbruno\b/ });
    expectNoMissingTexts();
    fireEvent.click(within(bruno).getByRole("switch"));
    expect(await screen.findByText(/Não dá para tirar/)).toBeTruthy();
    expectNoMissingTexts();
  });

  it("an empty list and a failed request", async () => {
    const api = server();
    api.failWith = 500;
    renderPanel("/teacher/groups", api, { locale: "pt-br" });
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeTruthy();
    expectNoMissingTexts();
  });
});

describe("the texts of the panel", () => {
  it("every language has the same panel texts, none of them empty", () => {
    const panelKeys = Object.keys(UI_TEXT.ru).filter((key) =>
      /^(panel|tab|group|people|person|role)/.test(key),
    );
    for (const locale of ["ru", "pt-br"] as const) {
      for (const key of panelKeys) {
        expect((UI_TEXT[locale] as Record<string, string>)[key], `${locale}.${key}`).toBeTruthy();
      }
    }
  });
});
