import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lessonsOf } from "../../../src/features/lessons/catalog.ts";
import { lesson, openAccount, project, record } from "../account/account-server.ts";

const blocks = lessonsOf("blocks");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a student's home page", () => {
  it.fails(
    "greets the student by first name and shows the next class, balance and current lesson",
    async () => {
      const started = blocks[1]!;
      openAccount("/", {
        lessons: [
          lesson(1, "Отменённая", 1, { status: "cancelled" }),
          lesson(2, "Дальняя", 4),
          lesson(3, "Океан", 2, { teacher: { name: "Анна", mc_nick: "Annie" } }),
        ],
        left: { group: 5 },
        progress: [record(started.id, [started.steps[0]!.id])],
      });

      expect(await screen.findByRole("heading", { name: "Привет, Максим!", level: 1 })).toBeVisible();
      expect(screen.queryByText("Где будем программировать?")).toBeNull();
      expect(screen.queryByTestId("island-blocks")).toBeNull();
      expect(screen.queryByTestId("island-python")).toBeNull();
      expect(await screen.findByText("Следующий урок")).toBeVisible();
      expect(await screen.findByText(/Анна/)).toBeVisible();
      const main = screen.getByRole("main");
      expect(main).toHaveTextContent("Океан");
      expect(main).not.toHaveTextContent(/Отменённая|Дальняя/);
      expect(main).toHaveTextContent(/5\s*уроков/);
      expect(await screen.findByRole("link", { name: "Продолжить урок" })).toHaveAttribute(
        "href",
        `/blocks?lesson=${started.id}`,
      );
      expect(main).toHaveTextContent(started.title.ru);
    },
  );

  it.fails("offers courses, settings and the gallery, with both editors in Studio", async () => {
    openAccount("/");
    expect(await screen.findByRole("link", { name: "Все курсы" })).toHaveAttribute(
      "href",
      "/account/progress",
    );
    expect(screen.getByRole("link", { name: "Настройки" })).toHaveAttribute("href", "/account/settings");
    expect(screen.getByRole("link", { name: "Галерея" })).toHaveAttribute("href", "/gallery");
    fireEvent.click(screen.getByRole("button", { name: "Студия" }));
    expect(await screen.findByRole("menuitem", { name: "McConstructor" })).toHaveAttribute("href", "/blocks");
    expect(screen.getByRole("menuitem", { name: "Python Minecraft" })).toHaveAttribute("href", "/ide");
  });

  it.fails("opens projects from both editors through either entry to the full list", async () => {
    for (const [entry, name, path, language, id] of [
      ["Все проекты", "Башня", "/ide", "python", "1"],
      ["Мои проекты", "Замок", "/blocks", "mcconstructor", "2"],
    ] as const) {
      const { router, unmount } = openAccount("/", {
        projects: [
          project(1, "Башня", "python", 9),
          project(2, "Замок", "mcconstructor", 2),
          project(3, "Змейка", "python", 1),
          project(4, "Река", "mcconstructor", 3),
        ],
      });
      expect(await screen.findByText("Змейка")).toBeVisible();
      expect(screen.getByText("Замок")).toBeVisible();
      expect(screen.getByText("Река")).toBeVisible();
      expect(screen.queryByText("Башня")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: entry }));
      const dialog = within(await screen.findByRole("dialog", { name: "Мои проекты" }));
      expect(await dialog.findByText("Башня")).toBeVisible();
      expect(dialog.getByText("Замок")).toBeVisible();
      fireEvent.click(dialog.getByText(name));
      await waitFor(() => expect(router.state.location.pathname).toBe(path));
      expect(localStorage.getItem(`mcide:project:${language}:user-1`)).toBe(id);
      unmount();
    }
  });

  it.fails("helps a new student start even before a class is booked or a project saved", async () => {
    openAccount("/");
    expect(await screen.findByText("В ближайшие 30 дней занятий нет.")).toBeVisible();
    expect(await screen.findByText("Здесь появятся твои проекты.")).toBeVisible();
    expect(await screen.findByRole("link", { name: "Начать урок" })).toHaveAttribute(
      "href",
      `/blocks?lesson=${blocks[0]!.id}`,
    );
  });

  it.fails("uses the saved Portuguese locale with the student's own name", async () => {
    openAccount("/", { locale: "pt-br", lessons: [lesson(1, "Oceano", 2)] });
    expect(await screen.findByRole("heading", { name: "Olá, Максим!", level: 1 })).toBeVisible();
    expect(await screen.findByText("Próxima aula")).toBeVisible();
    expect(screen.queryByText("Onde vamos programar?")).toBeNull();
  });

  it.fails("keeps lessons available while the student retries a failed projects request", async () => {
    const { server } = openAccount("/", {
      lessons: [lesson(1, "Океан", 2)],
      projects: [project(1, "Замок", "mcconstructor", 1)],
      down: ["/api/projects"],
    });
    expect(await screen.findByText(/Океан/)).toBeVisible();
    expect(await screen.findByRole("link", { name: "Начать урок" })).toBeVisible();
    const retry = await screen.findByRole("button", { name: "Попробовать ещё раз" });
    server.down.delete("/api/projects");
    fireEvent.click(retry);
    expect(await screen.findByText("Замок")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Попробовать ещё раз" })).toBeNull();
  });

  it.fails("shows where the student is in the course and in the lesson", async () => {
    const started = blocks[1]!;
    openAccount("/", { progress: [record(started.id, [started.steps[0]!.id])] });
    await screen.findByRole("link", { name: "Продолжить урок" });
    const main = screen.getByRole("main");
    expect(main).toHaveTextContent(`Урок 2 из ${blocks.length}`);
    expect(main).toHaveTextContent(`Шаг 2 из ${started.steps.length}`);
    expect(main).toHaveTextContent(started.steps[1]!.title.ru);
  });

  it.fails("marks the days of this week that have a class, but not a cancelled one", async () => {
    openAccount("/", { lessons: [lesson(1, "Океан", 0), lesson(2, "Река", 0, { status: "cancelled" })] });
    expect(await screen.findAllByText("есть урок")).toHaveLength(1);
    expect(screen.getByRole("main")).toHaveTextContent(/Сегодня, \d\d:\d\d–\d\d:\d\d/);
  });

  it.fails("shows no balance while lessons are not counted", async () => {
    openAccount("/");
    await screen.findByRole("link", { name: "Начать урок" });
    expect(screen.queryByText("История уроков")).toBeNull();
  });

  it.fails("gives a teacher the panel instead of a balance", async () => {
    const { asked } = openAccount("/", { role: "teacher" });
    expect(await screen.findByRole("link", { name: "Главная" })).toHaveAttribute("aria-current", "page");
    expect(await screen.findByRole("link", { name: "Панель учителя" })).toHaveAttribute("href", "/teacher");
    expect(screen.queryByRole("link", { name: "Баланс" })).toBeNull();
    expect(asked("/api/my/balance")).toHaveLength(0);
  });
});
