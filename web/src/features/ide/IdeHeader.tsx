// IDE command bar: Run/Stop controls, plot reset and the save status; on the right the active project and the lesson.
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import type { JSX, ReactNode } from "react";

import { ProjectPanel } from "../../components/ProjectPanel.tsx";
import { ProjectStatus } from "../../components/ProjectStatus.tsx";
import { ResetPlotButton } from "../../components/ResetPlotButton.tsx";
import { RunButtons } from "../../components/RunButtons.tsx";
import type { ProjectSession, ProjectState } from "../../core/shared/project-session.ts";
import { useText } from "../../shared/i18n.tsx";
import { FRAME } from "../app/AppLayout.tsx";
import { useGalleryApi } from "../gallery/use-gallery-api.ts";
import type { RunSnapshot } from "./run-session.ts";

export interface IdeHeaderProps {
  /** The project session once the editor is loaded; null before. */
  projects: ProjectSession | null;
  projectState: ProjectState | null;
  run: RunSnapshot;
  onRun: () => void;
  onStop: () => void;
  /** Stops the program and clears the plot; rejects with a PlotApiError. */
  onResetPlot: () => Promise<void>;
  /** The Lesson button and the toggle of its panel, after the project; none without lessons. */
  lessonControl?: ReactNode;
}

export function IdeHeader({
  projects,
  projectState,
  run,
  onRun,
  onStop,
  onResetPlot,
  lessonControl,
}: IdeHeaderProps): JSX.Element {
  const text = useText();
  const narrow = useMediaQuery("(max-width: 50rem)");
  const gallery = useGalleryApi();

  return (
    <Toolbar
      label={text.ideToolbar}
      size="lg"
      gap={3}
      style={{
        overflowX: "auto",
        marginBottom: FRAME,
        padding: "var(--spacing-1) var(--spacing-2)",
        backgroundColor: "var(--color-background-surface)",
        border: "thin solid var(--color-border)",
        borderRadius: "var(--radius-container)",
      }}
      startContent={
        <HStack gap={2} align="center" wrap="wrap">
          <RunButtons
            canRun={run.canRun}
            preparing={run.python.state === "loading" || run.checking}
            stopDisabled={run.stopDisabled}
            onRun={onRun}
            onStop={onStop}
          />
          <ResetPlotButton onReset={onResetPlot} />
          {(!narrow || projectState?.status === "error") && <ProjectStatus state={projectState} />}
        </HStack>
      }
      endContent={
        <HStack gap={2} align="center">
          <ProjectPanel session={projects} state={projectState} gallery={gallery} />
          {lessonControl}
        </HStack>
      }
    />
  );
}
