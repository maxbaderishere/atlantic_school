// Scenarios of the lesson mode: hints and checks of the tasks of a lesson.
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { lessonPanel, readyToRun, runProgram, savedStorage, setupLessons } from "./lesson-setup.tsx";

describe("lesson tasks", () => {
  it.fails("hints open one by one", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Скажи привет"));
    await within(panel).findByRole("heading", { name: "Скажи привет" });
    expect(within(panel).queryByText(/Используй команду print/)).toBeNull();

    fireEvent.click(within(panel).getByRole("button", { name: "Подсказка" }));
    expect(await within(panel).findByText(/Используй команду print/)).toBeInTheDocument();
    expect(within(panel).getByText("Подсказка 1")).toBeInTheDocument();
    expect(within(panel).queryByText(/Напиши print/)).toBeNull();

    fireEvent.click(within(panel).getByRole("button", { name: "Подсказка" }));
    expect(await within(panel).findByText(/Напиши print/)).toBeInTheDocument();
    expect(within(panel).getByText("Подсказка 2")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Подсказка" })).toBeNull();
  });

  it.fails("opened hints stay open after a reload", async () => {
    const first = setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Скажи привет"));
    await within(panel).findByRole("heading", { name: "Скажи привет" });
    fireEvent.click(within(panel).getByRole("button", { name: "Подсказка" }));
    await within(panel).findByText(/Используй команду print/);

    const saved = savedStorage();
    first.unmount();
    setupLessons({ path: "/ide?lesson=first-steps", storage: saved });
    const panel2 = await lessonPanel();
    fireEvent.click(within(panel2).getByText("Скажи привет"));
    expect(await within(panel2).findByText(/Используй команду print/)).toBeInTheDocument();
    expect(within(panel2).queryByText(/Напиши print/)).toBeNull();
  });

  it.fails("a run without errors does a run-ok task", async () => {
    const { runner } = setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    await readyToRun(runner);
    fireEvent.click(within(panel).getByText("Скажи привет"));
    await within(panel).findByText("Ещё не сделано");
    expect(within(panel).getByText("Нажми «Старт» — задание проверится само.")).toBeInTheDocument();

    await runProgram(runner, "ok");

    expect(await within(panel).findByText("Сделано")).toBeInTheDocument();
    expect(within(panel).queryByText("Ещё не сделано")).toBeNull();
  });

  it.fails("a run with an error does not do the task", async () => {
    const { runner } = setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    await readyToRun(runner);
    fireEvent.click(within(panel).getByText("Скажи привет"));
    await within(panel).findByText("Ещё не сделано");
    expect(within(panel).getByText("Нажми «Старт» — задание проверится само.")).toBeInTheDocument();

    await runProgram(runner, "error");

    expect(await within(panel).findByText("Пока не получилось: попробуй ещё раз")).toBeInTheDocument();
    expect(within(panel).queryByText("Сделано")).toBeNull();
  });

  it.fails("a stopped run does not do the task", async () => {
    const { runner } = setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    await readyToRun(runner);
    fireEvent.click(within(panel).getByText("Скажи привет"));
    await within(panel).findByText("Ещё не сделано");
    expect(within(panel).getByText("Нажми «Старт» — задание проверится само.")).toBeInTheDocument();

    await runProgram(runner, "stopped");

    expect(await within(panel).findByText("Пока не получилось: попробуй ещё раз")).toBeInTheDocument();
    expect(within(panel).queryByText("Сделано")).toBeNull();
  });

  it.fails("while the check runs the task says so", async () => {
    const { runner } = setupLessons({
      path: "/ide?lesson=first-steps",
      taskChecks: { "run-ok": { check: () => new Promise(() => {}) } },
    });
    const panel = await lessonPanel();
    await readyToRun(runner);
    fireEvent.click(within(panel).getByText("Скажи привет"));
    await within(panel).findByText("Ещё не сделано");
    expect(within(panel).getByText("Нажми «Старт» — задание проверится само.")).toBeInTheDocument();

    await runProgram(runner, "ok");

    expect(await within(panel).findByText("Проверяется…")).toBeInTheDocument();
    expect(within(panel).queryByText("Сделано")).toBeNull();
  });

  it.fails("a task without a check is marked done by the student", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Своя программа"));
    await within(panel).findByRole("heading", { name: "Своя программа" });
    expect(within(panel).queryByText("Сделано")).toBeNull();

    fireEvent.click(within(panel).getByRole("button", { name: "Отметить как сделанное" }));

    expect(await within(panel).findByText("Сделано")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Отметить как сделанное" })).toBeNull();
  });

  it.fails("a run checks only the task that is open", async () => {
    const { runner } = setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    await readyToRun(runner);
    fireEvent.click(within(panel).getByText("Что такое программа"));

    await runProgram(runner, "ok");
    fireEvent.click(await within(panel).findByRole("button", { name: "← Назад" }));
    fireEvent.click(within(panel).getByText("Скажи привет"));

    expect(await within(panel).findByText("Ещё не сделано")).toBeInTheDocument();
    expect(within(panel).queryByText("Сделано")).toBeNull();
  });
});
