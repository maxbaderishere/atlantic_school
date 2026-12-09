import type { RunnerCallbacks } from "../../../src/core/runner.ts";
import type { RunnerLike } from "../../../src/features/shell/run-session.ts";

/** A runner that does nothing by itself: the test calls ready() and done(). */
export function fakeRunner(): RunnerLike & {
  handlers: RunnerCallbacks;
  runs: { files: Record<string, string>; entry: string | undefined }[];
  stops: number;
  disposed: number;
  startResult: boolean;
  ready(): void;
  done(): void;
} {
  let running = false;
  const fake = {
    handlers: {} as RunnerCallbacks,
    runs: [] as { files: Record<string, string>; entry: string | undefined }[],
    stops: 0,
    disposed: 0,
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
    ready(): void {
      fake.handlers.onReady?.();
    },
    done(): void {
      running = false;
      fake.handlers.onDone?.();
    },
  };
  return fake;
}
