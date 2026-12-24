import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { uiText } from "../../../src/core/shared/ui-text.ts";
import { HomePage } from "../../../src/features/home/HomePage.tsx";
import { renderRoutes } from "../../render.tsx";

describe("the home page of a guest", () => {
  it("each editor has an island of its own, a picture that screen readers skip", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    for (const [mode, island] of [
      ["McConstructor", "island-blocks"],
      ["Python MC", "island-python"],
    ] as const) {
      const picture = within(await screen.findByRole("link", { name: mode })).getByTestId(island);
      expect(picture).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("offers both modes, in Russian", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(await screen.findByText("Где будем программировать?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /McConstructor/ })).toHaveAttribute("href", "/blocks");
    expect(screen.getByRole("link", { name: /Python MC/ })).toHaveAttribute("href", "/ide");
    expect(document.title).toBe("Atlantic School");
  });

  it("in Portuguese with the saved language", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }], { locale: "pt-br" });
    expect(await screen.findByText("Onde vamos programar?")).toBeInTheDocument();
    expect(screen.getByText("Aprendemos a pensar em algoritmos com blocos")).toBeInTheDocument();
  });

  it("picking Português switches the page at once and keeps it", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    // The switcher is in the main header, once the session check finds no one signed in
    fireEvent.click(await screen.findByRole("combobox", { name: /Язык/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Português" }));
    expect(await screen.findByText("Onde vamos programar?")).toBeInTheDocument();
    expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
    expect(screen.queryByText("Где будем программировать?")).toBeNull();
  });

  it("the McConstructor card opens the blocks page of this app", async () => {
    renderRoutes([
      { path: "/", element: <HomePage /> },
      { path: "/blocks", element: <p>blocks</p> },
    ]);
    fireEvent.click(await screen.findByRole("link", { name: /McConstructor/ }));
    expect(await screen.findByText("blocks")).toBeTruthy();
  });

  it("the Python MC card opens the IDE page of this app", async () => {
    renderRoutes([
      { path: "/", element: <HomePage /> },
      { path: "/ide", element: <p>python</p> },
    ]);
    fireEvent.click(await screen.findByRole("link", { name: /Python MC/ }));
    expect(await screen.findByText("python")).toBeTruthy();
  });

  it("the cards say what each mode teaches, and the Python mode is called Python MC", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(await screen.findByRole("link", { name: /Python MC/ })).toHaveAttribute("href", "/ide");
    expect(screen.getByText("Учимся алгоритмическому мышлению с помощью блоков")).toBeInTheDocument();
    expect(screen.getByText("Пишем настоящий код на Python в мире Minecraft")).toBeInTheDocument();
    expect(screen.queryByText(/Python IDE/)).toBeNull();
  });

  it("three steps tell how it works, the same for blocks and Python", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    const steps = (await screen.findAllByRole("heading", { level: 3 })).map((step) => step.textContent);
    expect(steps).toEqual(["1. Напиши свой код", "2. Нажми «Старт»", "3. Посмотри, что получилось"]);
    expect(screen.queryByText("Как это работает")).toBeNull();
  });

  it.each(["ru", "pt-br"] as const)("no text of the site mentions Scratch (%s)", (locale) => {
    expect(Object.values(uiText(locale)).filter((text) => /scratch/i.test(text))).toEqual([]);
  });

  it("both cards end with just Открыть: their titles already name the modes", async () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(await screen.findAllByText("Открыть")).toHaveLength(2);
  });
});
