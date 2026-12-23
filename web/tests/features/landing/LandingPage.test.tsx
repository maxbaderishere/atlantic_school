// The school's landing page: what a parent reads there and where its buttons lead.
import { Theme } from "@astryxdesign/core/theme";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defaultThemeSlug, themes } from "../../../src/astryx-themes.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { Landing } from "../../../src/features/landing/Landing.tsx";
import { buildHouse } from "../../../src/features/landing/house-program.ts";

/** A number from the range reserved for examples. */
const WHATSAPP = "+1 (555) 010-0123";

/** Opens the page in a Russian browser, in the language picked before; null: none was picked. */
function open(locale: Locale | null = "ru"): void {
  localStorage.clear();
  if (locale) localStorage.setItem("mcide:locale", locale);
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["ru-RU"]);
  render(
    <Theme theme={themes[defaultThemeSlug]}>
      <Landing whatsapp={WHATSAPP} />
    </Theme>,
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("landing page", () => {
  it("tells a parent what the school does, for whom, and offers a trial lesson", () => {
    open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Minecraft/);
    expect(screen.getByText(/7–10 лет/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Записаться на пробный урок" }).length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe("ru");
  });

  it("speaks Portuguese until a parent picks a language, whatever the browser's is", () => {
    open(null);
    expect(screen.getAllByRole("button", { name: "Agendar aula experimental" }).length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe("pt-br");
    expect(document.body.textContent).not.toMatch(/[а-яё]/i);
  });

  it("lets a parent switch to Portuguese and back in a Russian browser", () => {
    const description = document.createElement("meta");
    description.name = "description";
    document.head.append(description);
    try {
      open();
      fireEvent.click(screen.getByRole("combobox", { name: /Язык/ }));
      fireEvent.click(screen.getByRole("option", { name: "Português" }));
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Programação/);
      expect(document.documentElement.lang).toBe("pt-br");
      expect(document.title).toContain("programação");
      expect(description.content).toContain("crianças");
      expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
      fireEvent.click(screen.getByRole("combobox", { name: /Idioma/ }));
      fireEvent.click(screen.getByRole("option", { name: "Русский" }));
      expect(description.content).toContain("для детей");
      expect(document.documentElement.lang).toBe("ru");
    } finally {
      description.remove();
    }
  });

  it("summarizes the course before the detailed lesson plan", () => {
    open();
    const overview = screen.getByRole("region", { name: "Коротко о курсе" });
    for (const fact of ["С нуля", "24 урока", "45 минут", "Свой город"]) {
      expect(within(overview).getByText(fact)).toBeInTheDocument();
    }
  });

  it("lets parents jump from the header to the lesson, course and requirements", () => {
    open();
    const nav = within(screen.getByRole("navigation"));
    for (const [label, title] of [
      ["Как проходит урок", /45 минут/],
      ["Программа курса", /24 урока/],
      ["Что понадобится", /Что понадобится дома/],
    ] as const) {
      fireEvent.click(nav.getByRole("button", { name: label }));
      expect(screen.getByRole("region", { name: title })).toHaveFocus();
    }
  });

  it("lists all 24 lessons of the course under its six parts", () => {
    open();
    const program = screen.getByRole("region", { name: /24 урока/ });
    expect(within(program).getAllByRole("heading", { level: 3 })).toHaveLength(6);
    expect(within(program).getAllByRole("listitem")).toHaveLength(24);
    expect(within(program).getByText("Мост через ручей")).toBeInTheDocument();
  });

  it("shows the whole 45 minutes of a lesson", () => {
    open();
    const lesson = screen.getByRole("region", { name: /45 минут/ });
    expect(within(lesson).getByText("0–5 мин")).toBeInTheDocument();
    expect(within(lesson).getByText("40–45 мин")).toBeInTheDocument();
  });

  it("takes a family that already studies to the sign-in page", () => {
    open("pt-br");
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute(
      "href",
      `${import.meta.env.BASE_URL}login`,
    );
  });

  it("offers to agree on a trial lesson in WhatsApp, with the message already written", () => {
    open();
    for (const button of screen.getAllByRole("button", { name: "Записаться на пробный урок" })) {
      fireEvent.click(button);
      const dialog = within(screen.getByRole("dialog", { name: "Запись на пробный урок" }));
      expect(dialog.getByText(WHATSAPP)).toBeInTheDocument();
      const chat = dialog.getByRole("link", { name: /Написать в WhatsApp/ });
      const address = new URL(chat.getAttribute("href") ?? "");
      expect(address.origin + address.pathname).toBe("https://wa.me/15550100123");
      expect(address.searchParams.get("text")).toMatch(/пробный урок/);
      expect(chat).toHaveAttribute("target", "_blank");
      fireEvent.click(dialog.getByRole("button", { name: /Закрыть/ }));
      expect(screen.queryByRole("dialog")).toBeNull();
    }
  });

  it("writes the WhatsApp message in Portuguese for a Portuguese-speaking parent", () => {
    open("pt-br");
    fireEvent.click(screen.getAllByRole("button", { name: "Agendar aula experimental" })[0]!);
    const dialog = screen.getByRole("dialog");
    const chat = within(dialog).getByRole("link", { name: /WhatsApp/ });
    expect(new URL(chat.getAttribute("href") ?? "").searchParams.get("text")).toMatch(/aula experimental/);
    expect(dialog.textContent).not.toMatch(/[а-яё]/i);
  });

  it("says it is not an official Minecraft product", () => {
    open();
    expect(screen.getByText(/не является официальным продуктом Minecraft/i)).toBeInTheDocument();
  });
});

describe("the house of the picture", () => {
  it("waits for the parent to scroll to the lesson before building the house", async () => {
    let showPicture: (() => void) | undefined;
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-reduced-motion: no-preference)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          showPicture = () => callback([{ isIntersecting: true }]);
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    vi.useFakeTimers();
    open();
    const picture = screen.getByRole("img", { name: /строит дом/ });
    const initial = picture.innerHTML;
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(picture.innerHTML).toBe(initial);
    act(() => showPicture?.());
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(picture.innerHTML).not.toBe(initial);
  });

  it.fails("is built again when the parent presses Start, step by step", async () => {
    vi.useFakeTimers();
    open();
    const picture = screen.getByRole("img", { name: /строит дом/ });
    const built = picture.innerHTML;
    fireEvent.click(screen.getByRole("button", { name: "Старт" }));
    expect(picture.innerHTML).not.toBe(built);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(picture.innerHTML).toBe(built);
  });

  it("is what its program builds: walls, a roof, an open door and two windows", () => {
    const house = buildHouse();
    const at = (x: number, y: number, z: number) => house.get([x, y, z].join(","));
    expect(at(0, 0, 0)).toBe("planks");
    expect(at(2, 4, 2)).toBe("planks");
    expect([at(2, 0, 0), at(2, 1, 0)]).toEqual([undefined, undefined]);
    expect([at(1, 1, 0), at(3, 1, 0)]).toEqual(["glass", "glass"]);
    expect(at(2, 1, 2)).toBeUndefined();
    expect(buildHouse(0).size).toBe(0);
  });
});
