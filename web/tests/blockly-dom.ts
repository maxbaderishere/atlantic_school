// What the Blockly page needs that jsdom has not: ResizeObserver (the workspace follows its
// container) and document.fonts (the block font). Like the <dialog> stand-ins in setup.ts, they
// only fill gaps. Blockly is slow to open in jsdom, so Testing Library waits up to 5 s here.
// Import it first in every test file that opens a Blockly workspace.
import { configure } from "@testing-library/react";

export class StubResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver = StubResizeObserver;
}

if (!("fonts" in document)) {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: () => Promise.resolve([]) },
  });
}

// Blockly fetches its sounds from the media folder when a workspace opens; Node's fetch cannot
// resolve a relative URL and there is no server, so the request gets an empty answer.
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  typeof input === "string" && input.includes("/blockly-media/")
    ? Promise.resolve(new Response(new ArrayBuffer(0)))
    : realFetch(input, init);

configure({ asyncUtilTimeout: 5000 });
