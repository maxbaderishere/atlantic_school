// The header of the IDE, a shade lighter than the main header (the `section` surface): on the left
// green Start, red Stop and "Clear plot"; on the right the
// project with My projects. It only shows what Ide gives it; the run and the project sessions live
// in Ide.
import { HStack } from "@astryxdesign/core/HStack";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import type { JSX, ReactNode } from "react";

import { ProjectPanel } from "../../components/ProjectPanel.tsx";
import { ResetPlotButton } from "../../components/ResetPlotButton.tsx";
import { RunButtons } from "../../components/RunButtons.tsx";
import type { ProjectSession, ProjectState } from "../../core/shared/project-session.ts";
import { useText } from "../../shared/i18n.tsx";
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
  return (
    <Toolbar
      label={text.ideToolbar}
      variant="section"
      dividers={["bottom"]}
      gap={2}
      startContent={
        <>
          <RunButtons
            canRun={run.canRun}
            preparing={run.python.state === "loading"}
            stopDisabled={run.stopDisabled}
            onRun={onRun}
            onStop={onStop}
          />
          <ResetPlotButton onReset={onResetPlot} />
        </>
      }
      endContent={
        <HStack gap={2}>
          {lessonControl}
          <ProjectPanel session={projects} state={projectState} />
        </HStack>
      }
    />
  );
}
