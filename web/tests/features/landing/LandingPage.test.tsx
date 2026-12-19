// The school's landing page: what a parent reads there. Its buttons are placeholders for now.
import { Theme } from "@astryxdesign/core/theme";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentType } from "react";

import { defaultThemeSlug, themes } from "../../../src/astryx-themes.ts";

const modules = import.meta.glob<Record<string, unknown>>("../../../src/features/landing/*.{ts,tsx}");

/** Looked up by name: the files do not exist until the page is written. */
async function load<T>(file: string, name: string): Promise<T> {
  const read = modules[`../../../src/features/landing/${file}`];
  if (!read) throw new Error(`No ${file}`);
  return (await read())[name] as T;
}

/** A number from the range reserved for examples. */
const WHATSAPP = "+1 (555) 010-0123";

/** Opens the page in a browser with these languages. */
async function open(languages: string[] = ["ru-RU"]): Promise<void> {
  localStorage.clear();
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
  const Landing = await load<ComponentType<{ whatsapp?: string }>>("Landing.tsx", "Landing");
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
  it("tells a parent what the school does, for whom, and offers a trial lesson", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Minecraft/);
    expect(screen.getByText(/7–10 лет/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Записаться на пробный урок" }).length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe("ru");
  });

  it("speaks Portuguese to a parent whose browser does", async () => {
    await open(["pt-BR", "en"]);
    expect(screen.getAllByRole("button", { name: "Agendar aula experimental" }).length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe("pt-br");
    expect(document.body.textContent).not.toMatch(/[а-яё]/i);
  });

  it("lets a parent switch to Portuguese and back in a Russian browser", async () => {
    const description = document.createElement("meta");
    description.name = "description";
    document.head.append(description);
    try {
      await open();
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

  it("summarizes the course before the detailed lesson plan", async () => {
    await open();
    const overview = screen.getByRole("region", { name: "Коротко о курсе" });
    for (const fact of ["С нуля", "24 урока", "45 минут", "Свой город"]) {
      expect(within(overview).getByText(fact)).toBeInTheDocument();
    }
  });

  it("lets parents jump from the header to the lesson, course and requirements", async () => {
    await open();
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

  it("keeps the language picked in the app, whatever the browser's is", async () => {
    const landingLocale = await load<() => string>("landing-locale.ts", "landingLocale");
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["ru-RU"]);
    localStorage.setItem("mcide:locale", "pt-br");
    expect(landingLocale()).toBe("pt-br");
  });

  it("lists all 24 lessons of the course under its six parts", async () => {
    await open();
    const program = screen.getByRole("region", { name: /24 урока/ });
    expect(within(program).getAllByRole("heading", { level: 3 })).toHaveLength(6);
    expect(within(program).getAllByRole("listitem")).toHaveLength(24);
    expect(within(program).getByText("Мост через ручей")).toBeInTheDocument();
  });

  it("shows the whole 45 minutes of a lesson", async () => {
    await open();
    const lesson = screen.getByRole("region", { name: /45 минут/ });
    expect(within(lesson).getByText("0–5 мин")).toBeInTheDocument();
    expect(within(lesson).getByText("40–45 мин")).toBeInTheDocument();
  });

  it("its buttons are placeholders: a click leaves the page as it is", async () => {
    await open();
    const before = document.body.innerHTML;
    const address = location.href;
    for (const button of screen.getAllByRole("button")) fireEvent.click(button);
    expect(document.body.innerHTML).toBe(before);
    expect(location.href).toBe(address);
    expect(screen.queryAllByRole("link")).toEqual([]);
  });

  it.fails("takes a family that already studies to the sign-in page, in the same language", async () => {
    await open(["pt-BR"]);
    const signIn = screen.getByRole("link", { name: "Entrar" });
    expect(signIn).toHaveAttribute("href", "/next/login");
    signIn.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(signIn);
    expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
  });

  it.fails("offers to agree on a trial lesson in WhatsApp, with the message already written", async () => {
    await open();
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

  it.fails("writes the WhatsApp message in Portuguese for a Portuguese-speaking parent", async () => {
    await open(["pt-BR"]);
    fireEvent.click(screen.getAllByRole("button", { name: "Agendar aula experimental" })[0]!);
    const dialog = screen.getByRole("dialog");
    const chat = within(dialog).getByRole("link", { name: /WhatsApp/ });
    expect(new URL(chat.getAttribute("href") ?? "").searchParams.get("text")).toMatch(/aula experimental/);
    expect(dialog.textContent).not.toMatch(/[а-яё]/i);
  });

  it("says it is not an official Minecraft product", async () => {
    await open();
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
    await open();
    const picture = screen.getByRole("img", { name: /строит дом/ });
    const initial = picture.innerHTML;
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(picture.innerHTML).toBe(initial);
    act(() => showPicture?.());
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(picture.innerHTML).not.toBe(initial);
  });

  it("is what its program builds: walls, a roof, an open door and two windows", async () => {
    const build = await load<(steps?: number) => Map<string, string>>("house-program.ts", "buildHouse");
    const house = build();
    const at = (x: number, y: number, z: number) => house.get([x, y, z].join(","));
    expect(at(0, 0, 0)).toBe("planks");
    expect(at(2, 4, 2)).toBe("planks");
    expect([at(2, 0, 0), at(2, 1, 0)]).toEqual([undefined, undefined]);
    expect([at(1, 1, 0), at(3, 1, 0)]).toEqual(["glass", "glass"]);
    expect(at(2, 1, 2)).toBeUndefined();
    expect(build(0).size).toBe(0);
  });
});
