import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import type { JSX } from "react";
import { describe, expect, it } from "vitest";

import { RequireSession, useSession } from "../../../src/features/auth/session.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

const routes = [
  { element: <RequireSession />, children: [{ path: "/ide", element: <p>editor</p> }] },
  { path: "/login", element: <p>login</p> },
];

function SignOutProbe(): JSX.Element {
  const session = useSession();
  useEffect(() => {
    void session.signOut();
  }, [session]);
  return <p>probe</p>;
}

describe("RequireSession", () => {
  it("a page under RequireSession is shown with a session", async () => {
    renderRoutes(routes, { path: "/ide", session: testSession() });
    expect(await screen.findByText("editor")).toBeTruthy();
  });

  it("the server is asked once, even in StrictMode", async () => {
    const { refresh } = renderRoutes(routes, { path: "/ide", session: testSession() });
    await screen.findByText("editor");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("without a session it goes to the login page with next", async () => {
    const { router } = renderRoutes(routes, { path: "/ide" });
    expect(await screen.findByText("login")).toBeTruthy();
    expect(router.state.location.search).toBe("?next=%2Fide");
  });

  it("the query of the page is kept in next", async () => {
    const { router } = renderRoutes(routes, { path: "/ide?lesson=loops" });
    expect(await screen.findByText("login")).toBeTruthy();
    expect(router.state.location.search).toBe("?next=%2Fide%3Flesson%3Dloops");
  });

  it("signOut goes to the login page of this app", async () => {
    const { signOut } = renderRoutes(
      [{ element: <RequireSession />, children: [{ path: "/ide", element: <SignOutProbe /> }] }],
      { path: "/ide", session: testSession() },
    );
    await screen.findByText("probe");
    await waitFor(() => expect(signOut).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}login`));
  });

  it("a failed check says so and can try again", async () => {
    renderRoutes(routes, {
      path: "/ide",
      setupRefresh: (refresh) => {
        refresh.mockRejectedValueOnce(new Error("down"));
        refresh.mockResolvedValue(testSession());
      },
    });
    expect(await screen.findByText("Не получилось проверить вход: сервер не отвечает.")).toBeTruthy();
    expect(screen.getByText("Ошибка: down")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Попробовать ещё раз" }));
    expect(await screen.findByText("editor")).toBeTruthy();
  });
});
