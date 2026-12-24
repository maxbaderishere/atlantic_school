import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { ADMIN, BORIS, fakePanelServer } from "./fake-panel-server.ts";
import { renderPanel } from "./render-panel.tsx";
import { warmUp, WARM_UP_TIMEOUT_MS } from "./warm-up.tsx";

const server = () => fakePanelServer({ people: [ADMIN, BORIS] });

// Two tests end on the home page of the teacher, who is sent there: its first render is cold
beforeAll(
  () => warmUp("/", server(), (timeout) => screen.findByRole("heading", { name: /^Привет/ }, { timeout })),
  WARM_UP_TIMEOUT_MS,
);

/** The tabs of the panel; the side menu of the school has a "Расписание" and a "Галерея" of its own. */
const tabs = async () => within(await screen.findByRole("navigation", { name: "Панель учителя" }));

describe("the frame of the teacher panel", () => {
  it("a teacher has the tabs Schedule and Groups, and no People tab", async () => {
    renderPanel("/teacher", server(), { role: "teacher" });
    expect((await tabs()).getByRole("link", { name: "Расписание" })).toBeTruthy();
    expect((await tabs()).getByRole("link", { name: "Группы" })).toHaveAttribute("href", "/teacher/groups");
    expect((await tabs()).queryByRole("link", { name: "Люди" })).toBeNull();
  });

  it("an admin has all three tabs", async () => {
    renderPanel("/teacher", server());
    expect((await tabs()).getByRole("link", { name: "Расписание" })).toHaveAttribute("href", "/teacher");
    expect((await tabs()).getByRole("link", { name: "Группы" })).toHaveAttribute("href", "/teacher/groups");
    expect((await tabs()).getByRole("link", { name: "Люди" })).toHaveAttribute("href", "/teacher/people");
  });

  it("the schedule tab shows the calendar and is the current one", async () => {
    renderPanel("/teacher", server(), { role: "teacher" });
    expect(await screen.findByRole("button", { name: "Новый урок" })).toBeTruthy();
    expect((await tabs()).getByRole("link", { name: "Расписание" })).toHaveAttribute("aria-current", "true");
  });

  it("the current tab follows the address", async () => {
    renderPanel("/teacher/groups", server());
    expect((await tabs()).getByRole("link", { name: "Группы" })).toHaveAttribute("aria-current", "true");
    expect((await tabs()).getByRole("link", { name: "Расписание" })).not.toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("a teacher who opens /teacher/people by address is sent away", async () => {
    const { router } = renderPanel("/teacher/people", server(), { role: "teacher" });
    expect(await screen.findByRole("heading", { name: /^Привет/ })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/");
  });

  it("a teacher at /teacher/people never sees the people list", async () => {
    const people = server();
    renderPanel("/teacher/people", people, { role: "teacher" });
    await screen.findByRole("heading", { name: /^Привет/ });
    expect(people.callsTo("GET", "/api/people")).toHaveLength(0);
  });
});

describe("moving between the tabs of the panel", () => {
  it("goes back to the previous tab with one step of the browser", async () => {
    const { router } = renderPanel("/teacher", server());
    fireEvent.click((await tabs()).getByRole("link", { name: "Группы" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/teacher/groups"));
    fireEvent.click((await tabs()).getByRole("link", { name: "Люди" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/teacher/people"));
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/teacher/groups");
  });

  it("leaves this page where it is on a click that opens a new tab", async () => {
    const { router } = renderPanel("/teacher", server());
    fireEvent.click((await tabs()).getByRole("link", { name: "Группы" }), { ctrlKey: true });
    await act(async () => {});
    expect(router.state.location.pathname).toBe("/teacher");
  });
});
