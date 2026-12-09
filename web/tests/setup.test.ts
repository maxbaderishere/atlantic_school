import { expect, it, vi } from "vitest";

it("a dialog opens modal and closes with a close event", () => {
  const dialog = document.createElement("dialog");
  document.body.append(dialog);

  dialog.showModal();
  expect(dialog.open).toBe(true);

  dialog.onclose = vi.fn();
  dialog.close();
  expect(dialog.open).toBe(false);
  expect(dialog.onclose).toHaveBeenCalledTimes(1);
});
