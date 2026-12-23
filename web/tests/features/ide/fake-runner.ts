import { waitFor } from "@testing-library/react";
import { expect } from "vitest";

import type { SentCommand } from "../../../src/core/protocol.ts";
import type { RunnerCallbacks } from "../../../src/core/runner.ts";
import type { PlotApi } from "../../../src/core/shared/plot-api.ts";
import type { RunnerLike } from "../../../src/features/ide/run-session.ts";

/** The plot API of a student who is in the game. */
export function fakePlotApi(): PlotApi {
  return { reset: async () => {}, checkPlayer: async () => {} };
}

/** Waits for the program to start: Start first asks the server about the player. */
export async function runStarted(runner: RunnerLike): Promise<void> {
  await waitFor(() => expect(runner.isRunning()).toBe(true));
}

/** A runner that does nothing by itself: the test calls ready() and done(). */
export function fakeRunner(): RunnerLike & {
  handlers: RunnerCallbacks;
  runs: { files: Record<string, string>; entry: string | undefined }[];
  stops: number;
  disposed: number;
  /** What the student answered to input(). */
  answers: string[];
  startResult: boolean;
  /** The program calls input(). */
  ask(prompt: string): void;
  ready(): void;
  done(commands?: SentCommand[]): void;
} {
  let running = false;
  const fake = {
    handlers: {} as RunnerCallbacks,
    runs: [] as { files: Record<string, string>; entry: string | undefined }[],
    stops: 0,
    disposed: 0,
    answers: [] as string[],
    startResult: true,
    start(handlers: RunnerCallbacks): boolean {
      fake.handlers = handlers;
      return fake.startResult;
    },
    run(files: Record<string, string>, entry?: string): boolean {
      if (running) return false;
      fake.runs.push({ files, entry });
      running = true;
      return true;
    },
    stop(): void {
      fake.stops++;
    },
    isRunning: (): boolean => running,
    dispose(): void {
      fake.disposed++;
      running = false;
    },
    answer(text: string): boolean {
      fake.answers.push(text);
      return running;
    },
    ask(prompt: string): void {
      fake.handlers.onInput?.(prompt);
    },
    ready(): void {
      fake.handlers.onReady?.();
    },
    done(commands: SentCommand[] = []): void {
      running = false;
      fake.handlers.onDone?.(commands);
    },
  };
  return fake;
}
