// Scenarios of the check by commands: what the student reads after a run that built something.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildCatalog } from "../../../src/core/lessons/catalog.ts";
import type { SentCommand } from "../../../src/core/protocol.ts";
import { runStarted } from "../ide/fake-runner.ts";
import { FIXTURE_FILES } from "./lesson-fixtures.ts";
import { lessonPanel, readyToRun, runProgram, setupLessons } from "./lesson-setup.tsx";

const FAILED = "Пока не получилось: попробуй ещё раз";
const STONES = "«камень» стоит не на всех нужных местах: 1 из 2. Сверь координаты с заданием.";
const NO_CHAT = "Программа пока ничего не написала в чат.";

const NEEDS = [
  {
    blocks: {
      block: "stone",
      in: [
        [3, 0, -4],
        [3, 1, -4],
      ],
    },
  },
  { chat: {} },
];

/** The fixture lessons where "hello" is judged by its commands. */
function lessonsWith(needs: readonly object[] = NEEDS) {
  const path = "../../lessons/first-steps/lesson.json";
  const json = structuredClone(FIXTURE_FILES.lessons[path]) as { steps: { id: string; check?: object }[] };
  json.steps.find((step) => step.id === "hello")!.check = { type: "commands", needs };
  return buildCatalog({ ...FIXTURE_FILES, lessons: { ...FIXTURE_FILES.lessons, [path]: json } });
}

const stone = (y: number): SentCommand => ({
  type: "world",
  name: "place",
  args: { x: 3, y, z: -4, block: "stone" },
});
const bothStones: SentCommand = {
  type: "world",
  name: "fill",
  args: { x1: 3, y1: 0, z1: -4, x2: 3, y2: 1, z2: -4, block: "stone" },
};
const chat: SentCommand = { type: "player", name: "message", args: { text: "Готово" } };

/** Opens the task "Скажи привет" of the lesson and waits until Start can be pressed. */
async function openTask(needs?: readonly object[]) {
  const { runner } = setupLessons({ path: "/ide?lesson=first-steps", lessons: lessonsWith(needs) });
  const panel = await lessonPanel();
  await readyToRun(runner);
  fireEvent.click(within(panel).getByText("Скажи привет"));
  await within(panel).findByText("Ещё не сделано");
  return { runner, panel };
}

describe("a task checked by the commands of the program", () => {
  // H4
  it.fails("says how many of the blocks stand where they should", async () => {
    const { runner, panel } = await openTask();

    await runProgram(runner, "ok", [stone(0), chat]);

    expect(await within(panel).findByText(FAILED)).toBeInTheDocument();
    expect(within(panel).getByText(STONES)).toBeInTheDocument();
    expect(within(panel).queryByText("Сделано")).toBeNull();
  });

  // H4
  it.fails("is done by one fill and a message", async () => {
    const { runner, panel } = await openTask();

    await runProgram(runner, "ok", [bothStones, chat]);

    expect(await within(panel).findByText("Сделано")).toBeInTheDocument();
    expect(within(panel).queryByText(/стоит не на всех/)).toBeNull();
    expect(within(panel).queryByText(NO_CHAT)).toBeNull();
  });

  // H4
  it.fails("says that nothing was written to the chat", async () => {
    const { runner, panel } = await openTask();

    await runProgram(runner, "ok", [bothStones]);

    expect(await within(panel).findByText(NO_CHAT)).toBeInTheDocument();
    expect(within(panel).queryByText("Сделано")).toBeNull();
  });

  // H4
  it.fails("tells what is missing in Portuguese", async () => {
    const { runner } = setupLessons({
      path: "/ide?lesson=first-steps",
      lessons: lessonsWith(),
      locale: "pt-br",
    });
    const panel = await lessonPanel("Lição");
    await screen.findByRole("button", { name: "Executar" });
    act(() => runner.ready());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Executar" })).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(within(panel).getByText("Diga olá"));
    await within(panel).findByText("Ainda não feito");

    fireEvent.click(screen.getByRole("button", { name: "Executar" }));
    await runStarted(runner);
    act(() => runner.done([stone(0), chat]));

    expect(
      await within(panel).findByText(
        "«pedra» não está em todos os lugares certos: 1 de 2. Confira as coordenadas da tarefa.",
      ),
    ).toBeInTheDocument();
    expect(within(panel).queryByText(STONES)).toBeNull();
  });

  // H4
  it.fails("shows the requirement's own text instead of the ready one", async () => {
    const own = { ru: "Поставь камни друг на друга.", "pt-br": "Empilhe as pedras." };
    const { runner, panel } = await openTask([{ ...NEEDS[0], text: own }]);

    await runProgram(runner, "ok", [stone(0)]);

    expect(await within(panel).findByText(own.ru)).toBeInTheDocument();
    expect(within(panel).queryByText(STONES)).toBeNull();
  });

  // H4
  it.fails("gives no details when the run ended with an error", async () => {
    const { runner, panel } = await openTask();

    await runProgram(runner, "error", [bothStones, chat]);

    expect(await within(panel).findByText(FAILED)).toBeInTheDocument();
    expect(within(panel).queryByText(/стоит не на всех|в чат/)).toBeNull();
    expect(within(panel).queryByText("Сделано")).toBeNull();
  });

  // H4
  it.fails("stays done after a run that did nothing", async () => {
    const { runner, panel } = await openTask();
    await runProgram(runner, "ok", [bothStones, chat]);
    await within(panel).findByText("Сделано");

    await runProgram(runner, "ok", []);

    expect(within(panel).getByText("Сделано")).toBeInTheDocument();
    expect(within(panel).queryByText(FAILED)).toBeNull();
  });

  // H4
  it.fails("is done by a right run after a failed one", async () => {
    const { runner, panel } = await openTask();
    await runProgram(runner, "ok", [stone(0), chat]);
    await within(panel).findByText(FAILED);

    await runProgram(runner, "ok", [stone(0), stone(1), chat]);

    expect(await within(panel).findByText("Сделано")).toBeInTheDocument();
    expect(within(panel).queryByText(STONES)).toBeNull();
  });
});
