// The first render of the schedule in a test file pays for everything cold: the first use of the Astryx
// parts, the styles, the lazy calendar. Under a loaded machine that took longer than the 5 s a test waits
// for an element, and the first test of the file failed for being first. This renders the schedule once
// in `beforeAll`, which has a budget of its own, so every test starts warm.
import { cleanup, screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";

import { BORIS } from "./fake-panel-server.ts";
import { fakeScheduleServer } from "./fake-schedule-server.ts";
import { renderPanel } from "./render-panel.tsx";

/** How long the warm-up may take: the cold start of a loaded machine, not a test's wait. */
export const WARM_UP_TIMEOUT_MS = 60_000;

/**
 * Renders the schedule tab of a teacher until its lesson is on the screen, then removes it.
 * @param lessonStart When the lesson of the warm-up is, in the week the calendar shows: this week by
 *   default, the fixed week of the calendar fake in the file that uses one.
 */
export async function warmUpSchedule(lessonStart: Date = new Date()): Promise<void> {
  const server = fakeScheduleServer({
    people: [BORIS],
    groups: [[7, "Warm-up", 2, []]],
    lessons: [{ id: 1, group: 7, start: lessonStart }],
    actor: BORIS,
  });
  renderPanel("/teacher", server, { role: "teacher" });
  await screen.findByRole("button", { name: "Новый урок" }, { timeout: WARM_UP_TIMEOUT_MS });
  await waitFor(() => expect(document.querySelector('[data-lesson-id="1"]')).not.toBeNull(), {
    timeout: WARM_UP_TIMEOUT_MS,
  });
  cleanup();
  vi.unstubAllGlobals();
}
