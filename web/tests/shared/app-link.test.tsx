import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { LinkAdapter, serverPage } from "../../src/shared/app-link.tsx";

function show(href: string): HTMLElement {
  const router = createMemoryRouter([{ path: "/", element: <LinkAdapter href={href}>go</LinkAdapter> }], {
    basename: "/next",
    initialEntries: ["/next/"],
  });
  render(<RouterProvider router={router} />);
  return screen.getByRole("link", { name: "go" });
}

describe("LinkAdapter", () => {
  it("a path of the app goes through the router, below the basename", () => {
    expect(show("/blocks")).toHaveAttribute("href", "/next/blocks");
  });

  it("a full URL stays a plain link", () => {
    expect(show("https://example.com/ide")).toHaveAttribute("href", "https://example.com/ide");
  });

  it("a full URL given only as `to` keeps its address", () => {
    const router = createMemoryRouter(
      [{ path: "/", element: <LinkAdapter to="https://example.com/ide">go</LinkAdapter> }],
      { basename: "/next", initialEntries: ["/next/"] },
    );
    render(<RouterProvider router={router} />);
    expect(screen.getByRole("link", { name: "go" })).toHaveAttribute("href", "https://example.com/ide");
  });

  it("a URL without a scheme is not a path of the app", () => {
    expect(show("//example.com/ide")).toHaveAttribute("href", "//example.com/ide");
  });
});

describe("serverPage", () => {
  it("is a full URL of the same site", () => {
    expect(serverPage("/ide")).toBe(`${location.origin}/ide`);
  });
});
