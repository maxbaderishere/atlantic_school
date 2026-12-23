// /design shows every state of the account without a server.
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCALES } from "../../../src/core/shared/locale.ts";
import { accountFixtures } from "../../../src/features/account/views/fixtures.ts";
import { DesignPage } from "../../../src/features/design/DesignPage.tsx";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes } from "../../render.tsx";

const fetch = vi.fn(async (url: string): Promise<Response> => {
  throw new Error(`Unexpected request: ${url}`);
});

const fixtures = accountFixtures("ru");
/** Screens of the page and the states each shows; the dialog of the shop takes those of a purchase. */
const SCREENS: [string, string[]][] = [
  ...Object.entries(fixtures).map(([id, states]): [string, string[]] => [id, Object.keys(states)]),
  ["shopDialog", Object.keys(fixtures.purchase)],
];

function open(path: string, locale: (typeof LOCALES)[number]) {
  vi.stubGlobal("fetch", fetch);
  return renderRoutes([{ path: "/design", element: <DesignPage /> }], { path, locale });
}

afterEach(() => {
  vi.unstubAllGlobals();
  fetch.mockClear();
});

describe("the page of the states of the account", () => {
  it.each(LOCALES.flatMap((locale) => SCREENS.map(([id, names]) => [id, locale, names] as const)))(
    "draws %s in %s without a request",
    (id, locale, names) => {
      open(`/design?screen=${id}`, locale);
      for (const name of names) {
        expect(screen.getByRole("heading", { name: `${id}: ${name}` })).toBeInTheDocument();
      }
      for (const button of screen.queryAllByRole("button", { name: /^open / })) {
        fireEvent.click(button);
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole("button", { name: /Закрыть|Отмена|Fechar|Cancelar|Close/ })[0]!);
      }
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("is a page of the app, open to anyone while developing", async () => {
    vi.stubGlobal("fetch", fetch);
    renderRoutes(routes[0]!.children!, { path: "/design?screen=balance" });
    expect(await screen.findByText("account-fixtures")).toBeVisible();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("the states that can be looked at", () => {
  // F11
  it.fails("include a lesson list that is loading or failed, and every end of a payment", () => {
    expect(Object.keys(fixtures.lessons)).toEqual(expect.arrayContaining(["loading", "failed"]));
    expect(Object.keys(fixtures.paymentStatus)).toEqual(
      expect.arrayContaining(["failed", "cancelled", "refunded", "code-copied", "code-not-copied"]),
    );
  });
});
