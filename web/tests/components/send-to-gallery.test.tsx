// "My projects" → "To the gallery": the form, the photo and the state of the check in the list.
import { Theme } from "@astryxdesign/core/theme";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { components } from "../../src/api/schema.ts";
import { defaultThemeSlug, themes } from "../../src/astryx-themes.ts";
import { ProjectsDialog } from "../../src/components/ProjectsDialog.tsx";
import type { ProjectsDialogHandle } from "../../src/components/ProjectsDialog.tsx";
import { LocaleProvider } from "../../src/shared/i18n.tsx";
import { galleryEntry } from "../features/gallery/fake-gallery-server.ts";
import { fakeSession } from "./fake-projects.ts";

type Entry = components["schemas"]["ReviewedEntry"];

const data = { format: "python", version: 1, files: { "main.py": "a" } };

/** The gallery of one student: what they sent, by project. */
function fakeGallery(sent: Entry[] = []) {
  const entries = new Map(sent.map((entry) => [entry.project_id, entry]));
  return {
    entries,
    mine: vi.fn(async () => [...entries.values()]),
    submit: vi.fn(async (projectId: number, body: { title: string; description: string }) => {
      const entry = galleryEntry(1, { project_id: projectId, title: body.title, status: "pending" });
      entries.set(projectId, entry);
      return entry;
    }),
    withdraw: vi.fn(async (projectId: number) => {
      entries.delete(projectId);
      return null;
    }),
    photo: vi.fn(async () => new Blob(["picture"])),
  };
}

async function openList(gallery: ReturnType<typeof fakeGallery>) {
  const fake = fakeSession();
  fake.api.projects.set(1, { id: 1, name: "Дом", data, revision: 1 });
  await fake.session.start();
  const ref = createRef<ProjectsDialogHandle>();
  const extra = { gallery };
  render(
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">
        <ProjectsDialog ref={ref} session={fake.session} {...extra} />
      </LocaleProvider>
    </Theme>,
  );
  await act(async () => ref.current!.showList());
  await screen.findByText("Дом");
  return fake;
}

/** Opens the form of the only project and returns it. */
async function openForm(): Promise<HTMLElement> {
  fireEvent.click(screen.getByRole("button", { name: "В галерею" }));
  return (await screen.findByRole("button", { name: "Отправить на проверку" })).closest("form")!;
}

const send = async (form: HTMLElement): Promise<void> => {
  await act(async () => fireEvent.click(within(form).getByRole("button", { name: "Отправить на проверку" })));
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("sending a project to the gallery", () => {
  it.fails("the title starts as the project's name; after sending the list says it waits", async () => {
    const gallery = fakeGallery();
    await openList(gallery);
    const form = await openForm();
    expect(within(form).getByLabelText(/Название/)).toHaveValue("Дом");
    fireEvent.change(within(form).getByLabelText(/Описание/), { target: { value: "С окнами" } });
    await send(form);
    expect(gallery.submit).toHaveBeenCalledWith(1, { title: "Дом", description: "С окнами" });
    expect(await screen.findByText(/На проверке/)).toBeInTheDocument();
  });

  it.fails("a big photo is shrunk before it is sent", async () => {
    const canvas = { width: 0, height: 0 };
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 4000, height: 2000, close: () => {} })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillRect: () => {},
      drawImage: () => {},
    } as unknown as null);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
      this: HTMLCanvasElement,
      done,
    ) {
      canvas.width = this.width;
      canvas.height = this.height;
      done(new Blob(["small"], { type: "image/jpeg" }));
    });
    const gallery = fakeGallery();
    await openList(gallery);
    const form = await openForm();
    const file = new File(["big"], "castle.png", { type: "image/png" });
    fireEvent.change(form.querySelector("input[type=file]")!, { target: { files: [file] } });
    await send(form);
    await waitFor(() => expect(gallery.submit).toHaveBeenCalled());
    expect(gallery.submit.mock.calls[0]![1]).toMatchObject({ photo: btoa("small") });
    expect(canvas).toEqual({ width: 1280, height: 640 });
  });

  it.fails("a file that is no picture is explained and nothing is sent", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => {
        throw new Error("decode");
      }),
    );
    const gallery = fakeGallery();
    await openList(gallery);
    const form = await openForm();
    const file = new File(["text"], "castle.png", { type: "image/png" });
    fireEvent.change(form.querySelector("input[type=file]")!, { target: { files: [file] } });
    await send(form);
    expect(await within(form).findByText(/картинка не открылась/)).toBeInTheDocument();
    expect(gallery.submit).not.toHaveBeenCalled();
  });

  it.fails("unsaved changes of the open project are saved before it is sent", async () => {
    const gallery = fakeGallery();
    const { session, editor, api } = await openList(gallery);
    await act(async () => session.open(1));
    act(() => editor.type("new code"));
    gallery.submit.mockImplementationOnce(async () => {
      expect(api.projects.get(1)!.data.files["main.py"]).toBe("new code");
      return galleryEntry(1, { project_id: 1, status: "pending" });
    });
    await send(await openForm());
    expect(gallery.submit).toHaveBeenCalledOnce();
  });

  it.fails("a rejected project shows what the admin said", async () => {
    await openList(
      fakeGallery([galleryEntry(1, { project_id: 1, status: "rejected", note: "Добавь описание" })]),
    );
    expect(await screen.findByText(/Не принят/)).toBeInTheDocument();
    const form = await openForm();
    expect(within(form).getByText("Добавь описание")).toBeInTheDocument();
  });

  it.fails("a project is taken out of the gallery after yes", async () => {
    const gallery = fakeGallery([galleryEntry(1, { project_id: 1 })]);
    await openList(gallery);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const form = await openForm();
    await act(async () => fireEvent.click(within(form).getByRole("button", { name: "Убрать из галереи" })));
    expect(gallery.withdraw).toHaveBeenCalledWith(1);
  });

  it.fails("deleting a project from the gallery warns that it leaves the gallery too", async () => {
    await openList(fakeGallery([galleryEntry(1, { project_id: 1 })]));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await screen.findByText(/В галерее/);
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }));
    expect(confirm.mock.calls[0]![0]).toContain("из галереи");
  });

  it("when the gallery does not answer, the projects are still there", async () => {
    const gallery = fakeGallery();
    gallery.mine.mockRejectedValue(new Error("boom"));
    await openList(gallery);
    expect(screen.getByText("Дом")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "В галерею" })).toBeNull();
  });
});
