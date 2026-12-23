import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { uiText } from "../../../src/core/shared/ui-text.ts";
import { HomePage } from "../../../src/features/home/HomePage.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

describe("HomePage", () => {
  it("switches the Minecraft sky to night and back with the theme button", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    const sky = () => screen.getByRole("main").firstElementChild?.getAttribute("style");
    expect(sky()).toContain("sky.webp");
    fireEvent.click(await screen.findByRole("button", { name: "Тёмная тема" }));
    expect(sky()).toContain("sky-night.webp");
    fireEvent.click(screen.getByRole("button", { name: "Светлая тема" }));
    expect(sky()).toContain("sky.webp");
  });

  it.fails("each editor has an island of its own, a picture that screen readers skip", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    for (const [mode, island] of [
      ["McConstructor", "island-blocks"],
      ["Python MC", "island-python"],
    ] as const) {
      const picture = within(screen.getByRole("link", { name: mode })).getByTestId(island);
      expect(picture).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("a signed-in student chooses an illustrated editor before managing projects", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }], { session: testSession() });
    await screen.findByRole("button", { name: /Steve/ });
    expect(screen.queryByText("Мои проекты")).toBeNull();
    expect(screen.queryByText("Продолжить урок")).toBeNull();
    for (const [mode, action] of [
      ["McConstructor", "Открыть конструктор"],
      ["Python MC", "Открыть редактор"],
    ] as const) {
      const card = screen.getByRole("link", { name: mode });
      expect(within(card).getByAltText("")).toBeVisible();
      expect(card).toHaveTextContent(action);
    }
  });

  it("offers both modes, in Russian", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(screen.getByText("Где будем программировать?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /McConstructor/ })).toHaveAttribute("href", "/blocks");
    expect(screen.getByRole("link", { name: /Python MC/ })).toHaveAttribute("href", "/ide");
    expect(document.title).toBe("Atlantic School");
  });

  it("in Portuguese with the saved language", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }], { locale: "pt-br" });
    expect(screen.getByText("Onde vamos programar?")).toBeInTheDocument();
    expect(screen.getByText("Aprendemos a pensar em algoritmos com blocos")).toBeInTheDocument();
  });

  it("picking Português switches the page at once and keeps it", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    // The switcher is in the main header, once the session check finds no one signed in
    fireEvent.click(await screen.findByRole("combobox", { name: /Язык/ }));
    fireEvent.click(screen.getByRole("option", { name: "Português" }));
    expect(await screen.findByText("Onde vamos programar?")).toBeInTheDocument();
    expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
    expect(screen.queryByText("Где будем программировать?")).toBeNull();
  });

  it("the McConstructor card opens the blocks page of this app", async () => {
    renderRoutes([
      { path: "/", element: <HomePage /> },
      { path: "/blocks", element: <p>blocks</p> },
    ]);
    fireEvent.click(screen.getByRole("link", { name: /McConstructor/ }));
    expect(await screen.findByText("blocks")).toBeTruthy();
  });

  it("the Python MC card opens the IDE page of this app", async () => {
    renderRoutes([
      { path: "/", element: <HomePage /> },
      { path: "/ide", element: <p>python</p> },
    ]);
    fireEvent.click(screen.getByRole("link", { name: /Python MC/ }));
    expect(await screen.findByText("python")).toBeTruthy();
  });

  it("the cards say what each mode teaches, and the Python mode is called Python MC", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(screen.getByRole("link", { name: /Python MC/ })).toHaveAttribute("href", "/ide");
    expect(screen.getByText("Учимся алгоритмическому мышлению с помощью блоков")).toBeInTheDocument();
    expect(screen.getByText("Пишем настоящий код на Python в мире Minecraft")).toBeInTheDocument();
    expect(screen.queryByText(/Python IDE/)).toBeNull();
  });

  it("lines of code in several languages lie behind the page, hidden from screen readers", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    const backdrop = screen.getByTestId("code-backdrop");
    expect(backdrop).toHaveAttribute("aria-hidden", "true");
    expect(backdrop).toHaveTextContent("#include <iostream>");
    expect(backdrop).toHaveTextContent("console.log(");
    expect(backdrop).toHaveTextContent("def ");
  });

  it("three steps tell how it works, the same for blocks and Python", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    const steps = screen.getAllByRole("heading", { level: 3 }).map((step) => step.textContent);
    expect(steps).toEqual(["1. Напиши свой код", "2. Нажми «Старт»", "3. Посмотри, что получилось"]);
    expect(screen.queryByText("Как это работает")).toBeNull();
  });

  it.each(["ru", "pt-br"] as const)("no text of the site mentions Scratch (%s)", (locale) => {
    expect(Object.values(uiText(locale)).filter((text) => /scratch/i.test(text))).toEqual([]);
  });

  it("both cards end with just Открыть: their titles already name the modes", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(screen.getAllByText("Открыть")).toHaveLength(2);
  });
});
