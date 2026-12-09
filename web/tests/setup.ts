// Matchers such as toBeInTheDocument() for every test. Testing Library unmounts what a test
// rendered by itself: vitest's `globals` gives it the afterEach it looks for.
import "@testing-library/jest-dom/vitest";

// jsdom has no showModal(), show() or close() on <dialog>, and Astryx's Dialog calls them.
// These stand-ins only fill the gaps; real browsers use the native API. Files that run in the
// node environment (`// @vitest-environment node`) have no DOM, so they are skipped.
if (typeof HTMLDialogElement !== "undefined") {
  const dialogProto = HTMLDialogElement.prototype;
  if (!dialogProto.showModal) {
    dialogProto.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (!dialogProto.show) {
    dialogProto.show = function show(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (!dialogProto.close) {
    dialogProto.close = function close(this: HTMLDialogElement, returnValue?: string) {
      this.removeAttribute("open");
      if (returnValue !== undefined) this.returnValue = returnValue;
      this.dispatchEvent(new Event("close"));
    };
  }
}
