import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusPage } from "../src/features/status/StatusPage.tsx";
import { LocaleProvider } from "../src/shared/i18n.tsx";

describe("StatusPage", () => {
  it("says whether the page is cross-origin isolated", () => {
    render(
      <LocaleProvider initial="ru">
        <StatusPage isolated />
      </LocaleProvider>,
    );
    expect(screen.getByTestId("isolation")).toHaveTextContent("crossOriginIsolated: да");
  });

  it("says when it is not", () => {
    render(
      <LocaleProvider initial="ru">
        <StatusPage isolated={false} />
      </LocaleProvider>,
    );
    expect(screen.getByTestId("isolation")).toHaveTextContent("нет");
  });
});
