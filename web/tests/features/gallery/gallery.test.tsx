// The gallery: what a student sees there, and how an admin checks what was sent.
import "../../blockly-dom.ts";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";
import { BLOCKS_DATA, fakeGalleryServer, galleryEntry } from "./fake-gallery-server.ts";

// The panel is a lazy chunk: its cold start stays out of the waits of the tests
await import("../../../src/features/teacher/TeacherPanel.tsx");

function renderApp(
  path: string,
  server: ReturnType<typeof fakeGalleryServer>,
  role: "student" | "teacher" | "admin" = "student",
) {
  server.install();
  return renderRoutes(routes[0]!.children!, { path, session: testSession(role) });
}

beforeEach(() => {
  // jsdom has no object URLs
  URL.createObjectURL = () => "blob:photo";
  URL.revokeObjectURL = () => {};
});

afterEach(() => vi.unstubAllGlobals());

describe("the gallery", () => {
  it("the header leads a student to the approved projects", async () => {
    renderApp("/account", fakeGalleryServer([galleryEntry(1, { title: "Замок" })]));
    fireEvent.click(await screen.findByRole("link", { name: "Галерея" }));
    expect(await screen.findByText("Замок")).toBeInTheDocument();
    expect(screen.getByText("AnyaMC")).toBeInTheDocument();
  });

  it("an empty gallery says how to get into it", async () => {
    renderApp("/gallery", fakeGalleryServer([]));
    expect(await screen.findByText("В галерее пока пусто")).toBeInTheDocument();
  });

  it("a project opens with its description, photo and every file of the program", async () => {
    const entry = galleryEntry(1, { title: "Замок", description: "Четыре башни", has_photo: true });
    renderApp("/gallery", fakeGalleryServer([entry]));
    fireEvent.click(await screen.findByRole("link", { name: "Замок" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Замок" })).toBeInTheDocument();
    expect(screen.getByText("Четыре башни")).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "Фото проекта «Замок»" })).toHaveAttribute(
      "src",
      "blob:photo",
    );
    await waitFor(() => expect(document.body.textContent).toContain("build_castle()"));
    expect(document.body.textContent).toContain("TOWERS = 4");
  });

  it("a McConstructor project shows its blocks", async () => {
    const entry = galleryEntry(1, { language: "mcconstructor" });
    renderApp("/gallery/1", fakeGalleryServer([entry], { 1: BLOCKS_DATA }));
    const blocks = await screen.findByRole("region", { name: "Программа" });
    await waitFor(() => expect(blocks.querySelector(".blocklyDraggable, .blocklyBlock")).not.toBeNull());
    expect(blocks.querySelector(".blocklyToolbox")).toBeNull();
  });

  it("a project that is not in the gallery says so", async () => {
    renderApp("/gallery/77", fakeGalleryServer([]));
    expect(await screen.findByText("Этого проекта нет в галерее.")).toBeInTheDocument();
  });

  it("more projects come page by page", async () => {
    const entries = Array.from({ length: 30 }, (_, index) => galleryEntry(index + 1));
    renderApp("/gallery", fakeGalleryServer(entries));
    await screen.findByText("Проект 24");
    expect(screen.queryByText("Проект 25")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Показать ещё" }));
    expect(await screen.findByText("Проект 30")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Показать ещё" })).toBeNull();
  });
});

describe("the check of the gallery", () => {
  it("each empty moderation queue shows an empty state without a loading error", async () => {
    renderApp("/teacher/gallery", fakeGalleryServer([]), "admin");
    for (const label of ["На проверке", "В галерее", "Не принят"]) {
      fireEvent.click(await screen.findByText(label));
      expect(await screen.findByText("Здесь пока нет проектов.")).toBeVisible();
      expect(screen.queryByText("Не удалось загрузить список.")).toBeNull();
    }
  });

  const waiting = () => galleryEntry(5, { title: "Мост", status: "pending", revision: 3 });

  async function openWaiting(server: ReturnType<typeof fakeGalleryServer>): Promise<HTMLElement> {
    renderApp("/teacher/gallery", server, "admin");
    fireEvent.click(await screen.findByRole("button", { name: /^Мост/ }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.textContent).toContain("build_castle()"));
    return dialog;
  }

  it("an admin can scroll past a photo and blocks to the review controls", async () => {
    const entry = { ...waiting(), language: "mcconstructor" as const, has_photo: true };
    renderApp("/teacher/gallery", fakeGalleryServer([entry], { 5: BLOCKS_DATA }), "admin");
    fireEvent.click(await screen.findByRole("button", { name: /^Мост/ }));
    const dialog = within(await screen.findByRole("dialog"));
    const program = await dialog.findByRole("region", { name: "Программа" });
    const body = dialog.getByRole("region", { name: "Мост" });
    expect(body).toHaveStyle({ overflowY: "auto" });
    expect(body).toHaveAttribute("tabindex", "0");
    expect(body).toContainElement(program);
    expect(await within(body).findByRole("img", { name: "Фото проекта «Мост»" })).toBeVisible();
    expect(within(body).getByRole("textbox", { name: /Что сказать автору/ })).toBeVisible();
    expect(within(body).getByRole("button", { name: "Опубликовать" })).toBeVisible();
  });

  it("an admin reads the program and publishes the project", async () => {
    const server = fakeGalleryServer([waiting()]);
    const dialog = await openWaiting(server);
    fireEvent.click(within(dialog).getByRole("button", { name: "Опубликовать" }));
    await waitFor(() => expect(screen.queryByText("Мост")).toBeNull());
    expect(server.stored[0]).toMatchObject({ status: "approved" });
    expect(server.calls.find((call) => call.method === "POST")?.body).toMatchObject({ revision: 3 });
  });

  it("an admin rejects the project and tells the author why", async () => {
    const server = fakeGalleryServer([waiting()]);
    const dialog = await openWaiting(server);
    fireEvent.change(within(dialog).getByLabelText(/Что сказать автору/), {
      target: { value: "Добавь описание" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Не принимать" }));
    await waitFor(() =>
      expect(server.stored[0]).toMatchObject({ status: "rejected", note: "Добавь описание" }),
    );
  });

  it("a version sent meanwhile is not published", async () => {
    const server = fakeGalleryServer([waiting()]);
    const dialog = await openWaiting(server);
    server.stored[0]!.revision = 4;
    fireEvent.click(within(dialog).getByRole("button", { name: "Опубликовать" }));
    expect(await within(dialog).findByText(/уже изменился/)).toBeInTheDocument();
    expect(server.stored[0]).toMatchObject({ status: "pending" });
  });

  it("a teacher has no tab of the check", async () => {
    const server = fakeGalleryServer([waiting()]);
    const { router } = renderApp("/teacher/gallery", server, "teacher");
    // The header has a link of the same name to the gallery itself
    const links = await screen.findAllByRole("link", { name: "Галерея" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(links.map((link) => link.getAttribute("href"))).not.toContain("/teacher/gallery");
    expect(server.calls.some((call) => call.path.startsWith("/api/gallery/moderation"))).toBe(false);
  });
});
