import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusPage } from "../src/features/status/StatusPage.tsx";

describe("StatusPage", () => {
  it("says whether the page is cross-origin isolated", () => {
    render(<StatusPage isolated />);
    expect(screen.getByTestId("isolation")).toHaveTextContent("crossOriginIsolated: да");
  });

  it("says when it is not", () => {
    render(<StatusPage isolated={false} />);
    expect(screen.getByTestId("isolation")).toHaveTextContent("нет");
  });
});
