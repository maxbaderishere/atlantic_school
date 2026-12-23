// Scenarios of the lesson mode: the lesson panel, its steps and choosing a lesson.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { lessonPanel, openPicker, setupLessons, toolbar } from "./lesson-setup.tsx";

describe("lesson panel", () => {
  it.fails("opens a numbered step directly without marking the skipped tasks as done", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = within(await lessonPanel());
    fireEvent.click(panel.getByText("Что такое программа"));

    fireEvent.click(panel.getByRole("button", { name: /Шаг 3 из 3.*Своя программа/ }));
    expect(panel.getByRole("heading", { name: "Своя программа" })).toBeVisible();
    expect(panel.getByRole("button", { current: "step" })).toHaveAccessibleName(/Шаг 3 из 3/);
    expect(panel.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");

    fireEvent.click(panel.getByRole("button", { name: /Шаг 2 из 3.*Скажи привет/ }));
    expect(panel.getByRole("heading", { name: "Скажи привет" })).toBeVisible();
    expect(panel.getByText("Ещё не сделано")).toBeVisible();
  });

  it("shows the current step and advances to the next task without returning to the list", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = within(await lessonPanel());
    fireEvent.click(panel.getByText("Что такое программа"));
    expect(panel.getByText("Шаг 1 из 3")).toBeVisible();
    fireEvent.click(panel.getByRole("button", { name: "Далее" }));
    expect(panel.getByRole("heading", { name: "Скажи привет" })).toBeVisible();
    expect(panel.getByText("Шаг 2 из 3")).toBeVisible();
  });

  it("an unknown lesson in the address leaves free mode and drops the parameter", async () => {
    const { router } = setupLessons({ path: "/ide?lesson=nope" });
    await screen.findByRole("button", { name: "Старт" });
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
  });

  it("a lesson in the address opens its panel with the list of steps", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    expect(within(panel).getByRole("heading", { name: "Первые шаги" })).toBeInTheDocument();
    expect(within(panel).getByText("Что такое программа")).toBeInTheDocument();
    expect(within(panel).getByText("Скажи привет")).toBeInTheDocument();
    expect(within(panel).getByText("Своя программа")).toBeInTheDocument();
  });

  it("without a lesson the IDE is in free mode with a Lesson button", async () => {
    setupLessons();
    const bar = await toolbar();
    expect(within(bar).getByRole("button", { name: "Урок" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Задание" })).toBeNull();
  });

  it("a step opens from the list and Back returns to the list", async () => {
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

  it("the text of a step shows its picture and shows raw HTML as text", async () => {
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

  it("switching the language switches the lesson", async () => {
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

  it("choosing a lesson in the dialog opens it and writes it in the address", async () => {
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

  it("a long list of lessons scrolls under the title of the dialog", async () => {
    setupLessons();
    const dialog = await openPicker();
    // jsdom has no layout: the scroll area of Astryx is found by its class
    const area = within(dialog).getByText("Циклы").closest(".astryx-layout-content");
    expect(area).not.toBeNull();
    expect(area).not.toContainElement(within(dialog).getByRole("heading", { name: "Уроки" }));
  });

  it("Free mode in the dialog closes the lesson", async () => {
    const { router } = setupLessons({ path: "/ide?lesson=loops" });
    await lessonPanel();
    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Свободный режим"));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull());
    expect(router.state.location.search).toBe("");
  });

  it("coming back to a lesson shows its list of steps", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое программа"));
    await within(panel).findByRole("heading", { name: "Что такое программа" });

    const free = await openPicker();
    fireEvent.click(within(free).getByText("Свободный режим"));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull());

    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Первые шаги"));
    const back = await lessonPanel();
    expect(within(back).getByText("Скажи привет")).toBeInTheDocument();
    expect(within(back).getByText("Своя программа")).toBeInTheDocument();
    expect(within(back).queryByRole("button", { name: "← Назад" })).toBeNull();
  });

  it("Back of the browser returns to the previous lesson", async () => {
    const { router } = setupLessons({ path: "/ide?lesson=first-steps" });
    await lessonPanel();

    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Циклы"));
    await waitFor(() => expect(router.state.location.search).toBe("?lesson=loops"));

    await act(() => router.navigate(-1));
    await waitFor(() => expect(router.state.location.search).toBe("?lesson=first-steps"));
    const panel = await lessonPanel();
    expect(within(panel).getByRole("heading", { name: "Первые шаги" })).toBeInTheDocument();
  });

  it("Back and Forward of the browser into a lesson show its list of steps", async () => {
    const { router } = setupLessons({ path: "/ide" });
    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Первые шаги"));
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое программа"));
    await within(panel).findByRole("heading", { name: "Что такое программа" });

    await act(() => router.navigate(-1));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull());
    await act(() => router.navigate(1));
    const back = await lessonPanel();
    expect(within(back).getByText("Скажи привет")).toBeInTheDocument();
    expect(within(back).queryByRole("button", { name: "← Назад" })).toBeNull();
  });

  it("choosing the open lesson again does not add a history entry", async () => {
    const { router } = setupLessons({ path: "/ide" });
    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Первые шаги"));
    await lessonPanel();

    const again = await openPicker();
    fireEvent.click(within(again).getByText("Первые шаги"));

    await act(() => router.navigate(-1));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull());
    expect(router.state.location.search).toBe("");
  });
});
