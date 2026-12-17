// @vitest-environment jsdom
// Blockly's questions (the name of a variable, deleting it) in the school's dialogs.
import "../../blockly-dom.ts";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Locale } from "../../../src/core/shared/locale.ts";
import { BlocksPage } from "../../../src/features/blocks/BlocksPage.tsx";
import { RequireSession } from "../../../src/features/auth/session.tsx";
import { fakeApi } from "../../components/fake-projects.ts";
import { Blockly } from "../../core/constructor/harness.ts";
import { renderRoutes, testSession } from "../../render.tsx";
import { fakePlotApi, fakeRunner } from "../ide/fake-runner.ts";

type Workspace = ReturnType<typeof Blockly.inject>;

async function openPage(locale: Locale = "ru"): Promise<Workspace> {
  const { api } = fakeApi();
  renderRoutes(
    [
      {
        element: <RequireSession />,
        children: [
          {
            path: "/blocks",
            element: <BlocksPage runner={fakeRunner()} createApi={() => api} createPlotApi={fakePlotApi} />,
          },
        ],
      },
    ],
    { path: "/blocks", session: testSession(), locale },
  );
  await screen.findByText(locale === "ru" ? "События" : "Eventos", {}, { timeout: 15_000 });
  return Blockly.common.getMainWorkspace() as Workspace;
}

/** What the "Create variable" button of the toolbox does. */
function pressCreateVariable(workspace: Workspace): void {
  act(() => Blockly.Variables.createVariableButtonHandler(workspace));
}

const variableNames = (workspace: Workspace): string[] =>
  workspace
    .getVariableMap()
    .getAllVariables()
    .map((variable) => variable.getName());

describe("Blockly's dialogs", { timeout: 20_000 }, () => {
  it("a new variable is named in the school's dialog", async () => {
    const workspace = await openPage();
    pressCreateVariable(workspace);
    const dialog = await screen.findByRole("dialog", { name: "Имя новой переменной" });
    expect(document.querySelector(".blocklyDialog")).toBeNull();
    const input = within(dialog).getByRole("textbox", { name: "Имя новой переменной" });
    await waitFor(() => expect(input).toHaveFocus());
    fireEvent.change(input, { target: { value: "счёт" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Готово" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(variableNames(workspace)).toEqual(["счёт"]);
  });

  it("Cancel creates no variable", async () => {
    const workspace = await openPage("pt-br");
    pressCreateVariable(workspace);
    const dialog = await screen.findByRole("dialog", { name: "Nome da nova variável" });
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "x" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(variableNames(workspace)).toEqual([]);
  });

  it("a taken name is explained, then asked again", async () => {
    const workspace = await openPage();
    workspace.getVariableMap().createVariable("x");
    pressCreateVariable(workspace);
    const first = await screen.findByRole("dialog", { name: "Имя новой переменной" });
    fireEvent.change(within(first).getByRole("textbox"), { target: { value: "x" } });
    fireEvent.click(within(first).getByRole("button", { name: "Готово" }));
    const notice = await screen.findByRole("dialog", { name: "Переменная с именем 'x' уже существует." });
    expect(within(notice).queryByRole("textbox")).toBeNull();
    fireEvent.click(within(notice).getByRole("button", { name: "Готово" }));
    const again = await screen.findByRole("dialog", { name: "Имя новой переменной" });
    expect(within(again).getByRole("textbox")).toHaveValue("x");
  });

  it("a used variable is deleted only after the student agrees", async () => {
    const workspace = await openPage();
    const variable = workspace.getVariableMap().createVariable("x");
    for (let i = 0; i < 2; i++) {
      Blockly.serialization.blocks.append(
        { type: "variables_get", fields: { VAR: { id: variable.getId() } } },
        workspace,
      );
    }
    const title = "Удалить 2 использований переменной 'x'?";
    const askDelete = (): void => act(() => Blockly.Variables.deleteVariable(workspace, variable));

    askDelete();
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: title })).getByRole("button", { name: "Отмена" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(variableNames(workspace)).toEqual(["x"]);

    askDelete();
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: title })).getByRole("button", { name: "Удалить" }),
    );
    await waitFor(() => expect(variableNames(workspace)).toEqual([]));
  });

  it("renaming asks for the new name", async () => {
    const workspace = await openPage();
    const variable = workspace.getVariableMap().createVariable("x");
    act(() => Blockly.Variables.renameVariable(workspace, variable));
    const dialog = await screen.findByRole("dialog", { name: "Новое имя переменной 'x'" });
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "y" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Готово" }));
    await waitFor(() => expect(variableNames(workspace)).toEqual(["y"]));
  });
});
