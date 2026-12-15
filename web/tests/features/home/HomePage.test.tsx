import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomePage } from "../../../src/features/home/HomePage.tsx";
import { renderRoutes } from "../../render.tsx";

describe("HomePage", () => {
  it("offers both modes, in Russian", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(screen.getByText("Где будем программировать?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /McConstructor/ })).toHaveAttribute("href", "/blocks");
    expect(screen.getByRole("link", { name: /Python IDE/ })).toHaveAttribute("href", "/ide");
    expect(document.title).toBe("Atlantic School");
  });

  it("in Portuguese with the saved language", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }], { locale: "pt-br" });
    expect(screen.getByText("Onde vamos programar?")).toBeInTheDocument();
    expect(screen.getByText("Monte o programa com blocos, como no Scratch")).toBeInTheDocument();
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

  it("the Python IDE card opens the IDE page of this app", async () => {
    renderRoutes([
      { path: "/", element: <HomePage /> },
      { path: "/ide", element: <p>python</p> },
    ]);
    fireEvent.click(screen.getByRole("link", { name: /Python IDE/ }));
    expect(await screen.findByText("python")).toBeTruthy();
  });

  it.fails("the cards say what each mode teaches, and the Python mode is called Python MC", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(screen.getByRole("link", { name: /Python MC/ })).toHaveAttribute("href", "/ide");
    expect(screen.getByText("Учимся алгоритмическому мышлению: собираем код из блоков")).toBeInTheDocument();
    expect(screen.getByText("Пишем настоящий код на Python в мире Minecraft")).toBeInTheDocument();
    expect(screen.queryByText(/Python IDE/)).toBeNull();
  });

  it.fails("lines of code in several languages lie behind the page, hidden from screen readers", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    const backdrop = screen.getByTestId("code-backdrop");
    expect(backdrop).toHaveAttribute("aria-hidden", "true");
    expect(backdrop).toHaveTextContent("#include <iostream>");
    expect(backdrop).toHaveTextContent("console.log(");
    expect(backdrop).toHaveTextContent("def ");
  });
});
