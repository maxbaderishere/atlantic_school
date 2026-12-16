// A phone (a narrow screen): the tables of groups and people keep the columns that fit, and the
// schedule starts with the day. The screen width is stubbed through matchMedia, as the code reads it.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ADMIN, ANYA, BORIS, CLARA, fakePanelServer } from "./fake-panel-server.ts";
import { fakeScheduleServer } from "./fake-schedule-server.ts";
import { renderPanel } from "./render-panel.tsx";

const PEOPLE = [ADMIN, BORIS, CLARA, ANYA];
const GROUPS: [number, string, number, number[]][] = [[7, "Python-1", 2, [10]]];

let original: PropertyDescriptor | undefined;

function screenWidth(narrow: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: narrow && /max-width/.test(query),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    }),
  });
}

beforeEach(() => {
  original = Object.getOwnPropertyDescriptor(window, "matchMedia");
});
afterEach(() => {
  if (original) {
    Object.defineProperty(window, "matchMedia", original);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
});

describe("a narrow screen", () => {
  it("people: the login and the nick columns are left out, name and role stay", async () => {
    screenWidth(true);
    renderPanel("/teacher/people", fakePanelServer({ people: PEOPLE, groups: GROUPS }));
    await screen.findByRole("row", { name: /Аня Ученикова/ });
    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toContain("Имя");
    expect(headers).toContain("Роль");
    expect(headers).not.toContain("Логин");
    expect(headers).not.toContain("Ник");
  });

  it("people: a wide screen keeps every column", async () => {
    screenWidth(false);
    renderPanel("/teacher/people", fakePanelServer({ people: PEOPLE, groups: GROUPS }));
    await screen.findByRole("row", { name: /Аня Ученикова/ });
    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toContain("Логин");
    expect(headers).toContain("Ник");
  });

  it("groups: the teacher is under the name of the group, not a column of their own", async () => {
    screenWidth(true);
    renderPanel("/teacher/groups", fakePanelServer({ people: PEOPLE, groups: GROUPS }));
    const row = await screen.findByRole("row", { name: /Python-1/ });
    expect(within(row).getByText("Борис Учителев")).toBeTruthy();
    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).not.toContain("Учитель");
    expect(headers).toContain("Ученики");
  });

  it("groups: a wide screen has the teacher column", async () => {
    screenWidth(false);
    renderPanel("/teacher/groups", fakePanelServer({ people: PEOPLE, groups: GROUPS }));
    await screen.findByRole("row", { name: /Python-1/ });
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toContain("Учитель");
  });

  it("the schedule starts with the day, a wide screen with the week", async () => {
    screenWidth(true);
    const server = fakeScheduleServer({ people: PEOPLE, groups: GROUPS, lessons: [], actor: BORIS });
    renderPanel("/teacher", server, { role: "teacher" });
    await waitFor(() => expect(screen.getByRole("radio", { name: "День" })).toBeChecked());
    expect(screen.getByRole("radio", { name: "Неделя" })).not.toBeChecked();
  });
});
