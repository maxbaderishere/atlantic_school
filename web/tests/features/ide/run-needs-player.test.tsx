// The student's program runs only while their player is in the game: Start asks the server first.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createPlotApi } from "../../../src/core/shared/plot-api.ts";
import { RequireSession } from "../../../src/features/auth/session.tsx";
import { Ide } from "../../../src/features/ide/Ide.tsx";
import { fakeApi } from "../../components/fake-projects.ts";
import { renderRoutes, testSession } from "../../render.tsx";
import { fakeRunner } from "./fake-runner.ts";

const OFFLINE = "Чтобы запустить программу, зайди на сервер Minecraft под своим ником.";

function refusal(status: number, code: string | null): Response {
  return Response.json({ ok: false, error: "refused", data: code ? { code } : null }, { status });
}

function inGame(): Response {
  return Response.json({ ok: true, data: { player: "Steve" }, error: null });
}

/** An open IDE with Python ready; `answer` is what the server says to the check before a run. */
async function openIde(hasConsole: boolean, answer: () => Response | Promise<Response>) {
  const runner = fakeRunner();
  const api = fakeApi();
  const server = { answer };
  const fetch = vi.fn(async () => server.answer());
  renderRoutes(
    [
      {
        element: <RequireSession />,
        children: [
          {
            path: "/ide",
            element: (
              <Ide
                page={{ load: async () => {}, getFiles: () => ({ "main.py": "print(1)" }) }}
                titleKey="titleIde"
                hasConsole={hasConsole}
                runner={runner}
                createApi={() => api.api}
                createPlotApi={() => createPlotApi(fetch)}
              >
                <main>editor</main>
              </Ide>
            ),
          },
        ],
      },
    ],
    { path: "/ide", session: testSession() },
  );
  await screen.findByRole("button", { name: "Старт" });
  act(() => runner.ready());
  await startEnabled();
  return { runner, server, fetch };
}

async function startEnabled(): Promise<void> {
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"),
  );
}

function pressStart(): void {
  fireEvent.click(screen.getByRole("button", { name: "Старт" }));
}

describe.each([
  { name: "Python", hasConsole: true },
  { name: "McConstructor", hasConsole: false },
])("running a program in $name", ({ hasConsole }) => {
  it.fails("a student who is not on the server is asked to join, and nothing runs", async () => {
    const { runner } = await openIde(hasConsole, () => refusal(404, "player_not_found"));
    pressStart();
    expect((await screen.findAllByText(OFFLINE, {}, { timeout: 1000 })).length).toBeGreaterThan(0);
    expect(runner.runs).toEqual([]);
  });

  it.fails("after joining the server the same Start works", async () => {
    const { runner, server } = await openIde(hasConsole, () => refusal(404, "player_not_found"));
    pressStart();
    await screen.findAllByText(OFFLINE, {}, { timeout: 1000 });
    await startEnabled();
    server.answer = inGame;
    pressStart();
    await waitFor(() => expect(runner.runs.length).toBe(1));
  });
});

it.fails("a student without a plot is asked to join the server", async () => {
  const { runner } = await openIde(true, () => refusal(409, "no_plot"));
  pressStart();
  await screen.findAllByText(/У тебя ещё нет плота/, {}, { timeout: 1000 });
  expect(runner.runs).toEqual([]);
});

it.fails("with the Minecraft server down nothing runs and the student learns why", async () => {
  const { runner } = await openIde(true, () => refusal(503, null));
  pressStart();
  await screen.findAllByText(/Сервер Minecraft сейчас недоступен/, {}, { timeout: 1000 });
  expect(runner.runs).toEqual([]);
});

it.fails("a second press while the server is asked does not start a second program", async () => {
  let reply = (_: Response): void => {};
  const { runner, fetch } = await openIde(true, () => new Promise((resolve) => (reply = resolve)));
  pressStart();
  pressStart();
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1), { timeout: 1000 });
  expect(runner.runs).toEqual([]);
  act(() => reply(inGame()));
  await waitFor(() => expect(runner.runs.length).toBe(1));
});
