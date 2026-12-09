import { screen } from "@testing-library/react";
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
});
