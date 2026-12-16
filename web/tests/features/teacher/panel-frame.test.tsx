import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ADMIN, BORIS, fakePanelServer } from "./fake-panel-server.ts";
import { renderPanel } from "./render-panel.tsx";

const server = () => fakePanelServer({ people: [ADMIN, BORIS] });

describe("the frame of the teacher panel", () => {
  it.fails("a teacher has the tabs Schedule and Groups, and no People tab", async () => {
    renderPanel("/teacher", server(), { role: "teacher" });
    expect(await screen.findByRole("link", { name: "Расписание" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Группы" })).toHaveAttribute("href", "/teacher/groups");
    expect(screen.queryByRole("link", { name: "Люди" })).toBeNull();
  });

  it.fails("an admin has all three tabs", async () => {
    renderPanel("/teacher", server());
    expect(await screen.findByRole("link", { name: "Расписание" })).toHaveAttribute("href", "/teacher");
    expect(screen.getByRole("link", { name: "Группы" })).toHaveAttribute("href", "/teacher/groups");
    expect(screen.getByRole("link", { name: "Люди" })).toHaveAttribute("href", "/teacher/people");
  });

  it.fails("the schedule tab keeps the placeholder and is the current one", async () => {
    renderPanel("/teacher", server(), { role: "teacher" });
    expect(await screen.findByText("Скоро здесь появятся расписание, уроки и задания.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Расписание" })).toHaveAttribute("aria-current", "page");
  });

  it.fails("the current tab follows the address", async () => {
    renderPanel("/teacher/groups", server());
    expect(await screen.findByRole("link", { name: "Группы" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Расписание" })).not.toHaveAttribute("aria-current", "page");
  });

  it.fails("a teacher who opens /teacher/people by address is sent away", async () => {
    const { router } = renderPanel("/teacher/people", server(), { role: "teacher" });
    expect(await screen.findByRole("heading", { name: /Где будем программировать/ })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/");
  });

  it.fails("a teacher at /teacher/people never sees the people list", async () => {
    const people = server();
    renderPanel("/teacher/people", people, { role: "teacher" });
    await screen.findByRole("heading", { name: /Где будем программировать/ });
    expect(people.callsTo("GET", "/api/people")).toHaveLength(0);
  });
});
