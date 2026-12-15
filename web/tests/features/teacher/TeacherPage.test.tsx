import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { TeacherPage } from "../../../src/features/teacher/TeacherPage.tsx";
import { renderRoutes } from "../../render.tsx";

it("the teacher panel says what will be here and leads home", () => {
  renderRoutes([{ path: "/teacher", element: <TeacherPage /> }], { path: "/teacher" });
  expect(screen.getByRole("heading", { name: "Панель учителя" })).toBeTruthy();
  expect(screen.getByText("Скоро здесь появятся расписание, уроки и задания.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "На главную" })).toHaveAttribute("href", "/");
  expect(document.title).toBe("Панель учителя — Atlantic School");
});
