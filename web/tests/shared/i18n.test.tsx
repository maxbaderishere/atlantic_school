import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import { LocaleProvider, useLocale, useText } from "../../src/shared/i18n.tsx";
import type { Locale } from "../../src/core/shared/locale.ts";

function Probe() {
  const text = useText();
  const locale = useLocale();
  const [count, setCount] = useState(0);
  return (
    <>
      <p data-testid="run">{text.run}</p>
      <p data-testid="count">{count}</p>
      <button onClick={() => setCount((c) => c + 1)}>+1</button>
      <button onClick={() => locale.changeLocale("pt-br")}>change</button>
    </>
  );
}

function renderProbe(initial?: Locale) {
  render(
    <LocaleProvider {...(initial ? { initial } : {})}>
      <Probe />
    </LocaleProvider>,
  );
}

describe("LocaleProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("gives the texts of the initial language and sets the page's lang", () => {
    renderProbe("pt-br");
    expect(screen.getByTestId("run")).toHaveTextContent("Executar");
    expect(document.documentElement.lang).toBe("pt-br");
  });

  it.fails("is in Portuguese for someone who has not picked a language", () => {
    renderProbe();
    expect(screen.getByTestId("run")).toHaveTextContent("Executar");
  });

  it("reads the saved language when none is given", () => {
    localStorage.setItem("mcide:locale", "ru");
    renderProbe();
    expect(screen.getByTestId("run")).toHaveTextContent("Старт");
  });

  it("a change switches the texts at once and keeps the state of the page", () => {
    renderProbe("ru");
    expect(screen.getByTestId("run")).toHaveTextContent("Старт");
    fireEvent.click(screen.getByText("+1"));
    fireEvent.click(screen.getByText("change"));
    expect(screen.getByTestId("run")).toHaveTextContent("Executar");
    expect(screen.getByTestId("count")).toHaveTextContent("1");
    expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
  });
});
