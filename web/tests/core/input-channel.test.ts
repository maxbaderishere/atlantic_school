import { describe, expect, it, vi } from "vitest";
import {
  MAX_ANSWER_LENGTH,
  cancelQuestion,
  createInputBuffer,
  giveAnswer,
  isAsking,
  waitForAnswer,
} from "../../src/core/input-channel.ts";

const running = () => false;

/** Asks; the page reacts while the worker is about to sleep. */
function ask(page: (buffer: SharedArrayBuffer) => void, buffer = createInputBuffer()) {
  return waitForAnswer(buffer, () => page(buffer), running);
}

describe("input channel", () => {
  it.each(["7", "", "Привет, São Paulo 🏰"])("the answer %j comes through whole", (text) => {
    expect(ask((buffer) => giveAnswer(buffer, text))).toBe(text);
  });

  it("a short answer after a long one has nothing of the long one", () => {
    const buffer = createInputBuffer();
    ask((shared) => giveAnswer(shared, "длинный ответ"), buffer);
    expect(ask((shared) => giveAnswer(shared, "нет"), buffer)).toBe("нет");
  });

  it("an answer longer than the memory is cut", () => {
    const text = "я".repeat(MAX_ANSWER_LENGTH + 5);
    expect(ask((buffer) => giveAnswer(buffer, text))).toBe("я".repeat(MAX_ANSWER_LENGTH));
  });

  it("Stop ends the wait without an answer, and the next question works", () => {
    const buffer = createInputBuffer();
    expect(ask(cancelQuestion, buffer)).toBeUndefined();
    expect(ask((shared) => giveAnswer(shared, "7"), buffer)).toBe("7");
  });

  it("Stop pressed just before the question: the page is not asked", () => {
    const tellPage = vi.fn();
    const buffer = createInputBuffer();
    cancelQuestion(buffer);
    expect(waitForAnswer(buffer, tellPage, () => true)).toBeUndefined();
    expect(tellPage).not.toHaveBeenCalled();
  });

  it("an answer nobody asked for is refused", () => {
    const buffer = createInputBuffer();
    expect(giveAnswer(buffer, "7")).toBe(false);
    expect(isAsking(buffer)).toBe(false);
  });
});
