// IDE command bar: Run/Stop controls, plot reset and the save status; on the right the lesson trigger and active project menu.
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
  /** The Lesson button, before the project; none without lessons. */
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
      variant="section"
      dividers={["bottom"]}
      size="lg"
      gap={3}
      style={{ overflowX: "auto" }}
      startContent={
        <HStack gap={2} align="center">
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
          {lessonControl}
          <ProjectPanel session={projects} state={projectState} gallery={gallery} />
        </HStack>
      }
    />
  );
}
