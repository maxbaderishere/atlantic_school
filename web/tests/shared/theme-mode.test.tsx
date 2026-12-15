import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ThemeModeProvider, useThemeMode } from "../../src/shared/theme-mode.tsx";

function Toggle() {
  const { resolvedMode, setMode, toggleMode } = useThemeMode();
  return (
    <>
      <p>now {resolvedMode}</p>
      <button onClick={toggleMode}>toggle</button>
      <button onClick={() => setMode("system")}>system</button>
    </>
  );
}

const open = () => render(<ThemeModeProvider>{(mode) => <Toggle key={mode} />}</ThemeModeProvider>);

describe("theme mode", () => {
  beforeEach(() => localStorage.clear());

  it("the picked theme is applied at once and kept after a reload", () => {
    const first = open();
    expect(screen.getByText("now light")).toBeTruthy();
    fireEvent.click(screen.getByText("toggle"));
    expect(screen.getByText("now dark")).toBeTruthy();
    expect(document.documentElement.dataset.theme).toBe("dark");
    first.unmount();
    open();
    expect(screen.getByText("now dark")).toBeTruthy();
  });

  it("back to the system theme forgets the pick", () => {
    localStorage.setItem("mcide:themeMode", "dark");
    open();
    fireEvent.click(screen.getByText("system"));
    expect(screen.getByText("now light")).toBeTruthy();
  });

  it("a broken saved value is the system theme", () => {
    localStorage.setItem("mcide:themeMode", "pink");
    open();
    expect(screen.getByText("now light")).toBeTruthy();
  });
});
