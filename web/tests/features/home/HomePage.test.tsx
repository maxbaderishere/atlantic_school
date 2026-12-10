import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomePage } from "../../../src/features/home/HomePage.tsx";
import { renderRoutes } from "../../render.tsx";

describe("HomePage", () => {
  it("offers both modes, in Russian", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    expect(screen.getByText("Где будем программировать?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /McConstructor/ })).toHaveAttribute("href", "/blocks");
    expect(screen.getByRole("link", { name: /Python IDE/ })).toHaveAttribute(
      "href",
      `${location.origin}/ide`,
    );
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

  it("the Python IDE card is a full URL of the server's page, so the router does not take it", () => {
    renderRoutes([{ path: "/", element: <HomePage /> }]);
    // A path alone would go through the router below /next/; a full URL stays a plain link (app-link.test.tsx).
    expect(screen.getByRole("link", { name: /Python IDE/ })).toHaveAttribute(
      "href",
      `${location.origin}/ide`,
    );
  });

  it.fails("the Python IDE card opens the IDE page of this app", async () => {
    renderRoutes([
      { path: "/", element: <HomePage /> },
      { path: "/ide", element: <p>python</p> },
    ]);
    fireEvent.click(screen.getByRole("link", { name: /Python IDE/ }));
    expect(await screen.findByText("python")).toBeTruthy();
  });
});
