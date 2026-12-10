// Scenarios of the lesson mode: the lesson panel, its steps and choosing a lesson.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { lessonPanel, openPicker, setupLessons, toolbar } from "./lesson-setup.tsx";

describe("lesson panel", () => {
  it.fails("an unknown lesson in the address leaves free mode and drops the parameter", async () => {
    const { router } = setupLessons({ path: "/ide?lesson=nope" });
    await screen.findByRole("button", { name: "Старт" });
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
  });

  it.fails("a lesson in the address opens its panel with the list of steps", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    expect(within(panel).getByRole("heading", { name: "Первые шаги" })).toBeInTheDocument();
    expect(within(panel).getByText("Что такое программа")).toBeInTheDocument();
    expect(within(panel).getByText("Скажи привет")).toBeInTheDocument();
    expect(within(panel).getByText("Своя программа")).toBeInTheDocument();
  });

  it.fails("without a lesson the IDE is in free mode with a Lesson button", async () => {
    setupLessons();
    const bar = await toolbar();
    expect(within(bar).getByRole("button", { name: "Урок" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Задание" })).toBeNull();
  });

  it.fails("a step opens from the list and Back returns to the list", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое программа"));
    expect(await within(panel).findByRole("heading", { name: "Что такое программа" })).toBeInTheDocument();
    expect(within(panel).getByText(/по порядку/)).toBeInTheDocument();
    expect(within(panel).queryByText("Скажи привет")).toBeNull();
    fireEvent.click(within(panel).getByRole("button", { name: "← Назад" }));
    expect(await within(panel).findByText("Скажи привет")).toBeInTheDocument();
    expect(within(panel).queryByText(/по порядку/)).toBeNull();
  });

  it.fails("the text of a step shows its picture and shows raw HTML as text", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое программа"));
    expect(await within(panel).findByRole("img", { name: "Башня" })).toHaveAttribute(
      "src",
      "/assets/tower.png",
    );
    expect(within(panel).getByText(/<b>жирный<\/b>/)).toBeInTheDocument();
    expect(panel.querySelector("b")).toBeNull();
  });

  it.fails("switching the language switches the lesson", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое программа"));
    await within(panel).findByText(/по порядку/);
    fireEvent.click(await screen.findByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    const panelPt = await lessonPanel("Lição");
    expect(await within(panelPt).findByRole("heading", { name: "O que é um programa" })).toBeInTheDocument();
    expect(within(panelPt).getByText(/em ordem/)).toBeInTheDocument();
    fireEvent.click(within(panelPt).getByRole("button", { name: "← Voltar" }));
    expect(await within(panelPt).findByText("Diga olá")).toBeInTheDocument();
    expect(within(panelPt).getByRole("heading", { name: "Primeiros passos" })).toBeInTheDocument();
  });

  it.fails("choosing a lesson in the dialog opens it and writes it in the address", async () => {
    const { router } = setupLessons();
    const dialog = await openPicker();
    expect(within(dialog).getByText("Свободный режим")).toBeInTheDocument();
    expect(within(dialog).getByText("Первые шаги")).toBeInTheDocument();
    expect(within(dialog).getByText("Пишем первую программу")).toBeInTheDocument();
    expect(within(dialog).getByText("Циклы")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByText("Циклы"));
    const panel = await lessonPanel();
    expect(await within(panel).findByRole("heading", { name: "Циклы" })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?lesson=loops");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Уроки" })).toBeNull());
  });

  it.fails("Free mode in the dialog closes the lesson", async () => {
    const { router } = setupLessons({ path: "/ide?lesson=loops" });
    await lessonPanel();
    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Свободный режим"));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull());
    expect(router.state.location.search).toBe("");
  });
});
