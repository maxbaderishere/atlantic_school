import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { LocaleSwitcher } from "../../src/components/LocaleSwitcher.tsx";
import { LocaleProvider, useText } from "../../src/shared/i18n.tsx";

function Probe() {
  return <p data-testid="language">{useText().language}</p>;
}

function renderSwitcher() {
  render(
    <LocaleProvider initial="ru">
      <LocaleSwitcher />
      <Probe />
    </LocaleProvider>,
  );
}

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("lists every language by its own name", () => {
    renderSwitcher();
    fireEvent.click(screen.getByRole("combobox", { name: /Язык/ }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Русский", "Português"]);
  });

  it("picking a language switches the texts and saves it", () => {
    renderSwitcher();
    fireEvent.click(screen.getByRole("combobox", { name: /Язык/ }));
    fireEvent.click(screen.getByRole("option", { name: "Português" }));
    expect(screen.getByTestId("language").textContent).toBe("Idioma");
    expect(localStorage.getItem("mcide:locale")).toBe("pt-br");
  });
});
