// The header of the IDE, a shade lighter than the main header (the `section` surface): on the left
// green Start, red Stop (with the Python dot of McConstructor) and "Clear plot"; on the right the
// project with My projects. It only shows what Ide gives it; the run and the project sessions live
// in Ide.
import { Toolbar } from "@astryxdesign/core/Toolbar";
import type { JSX } from "react";

import { ProjectPanel } from "../../components/ProjectPanel.tsx";
import { PythonStatus } from "../../components/PythonStatus.tsx";
import { ResetPlotButton } from "../../components/ResetPlotButton.tsx";
import { RunButtons } from "../../components/RunButtons.tsx";
import type { ProjectSession, ProjectState } from "../../core/shared/project-session.ts";
import { useText } from "../../shared/i18n.tsx";
import { statusTooltip } from "./run-session.ts";
import type { RunSnapshot } from "./run-session.ts";

export interface IdeHeaderProps {
  /** The project session once the editor is loaded; null before. */
  projects: ProjectSession | null;
  projectState: ProjectState | null;
  run: RunSnapshot;
  /** McConstructor: the Python dot next to Start. */
  hasPythonStatus?: boolean;
  onRun: () => void;
  onStop: () => void;
  /** Stops the program and clears the plot; rejects with a PlotApiError. */
  onResetPlot: () => Promise<void>;
}

export function IdeHeader({
  projects,
  projectState,
  run,
  hasPythonStatus = false,
  onRun,
  onStop,
  onResetPlot,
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
          {hasPythonStatus ? (
            <PythonStatus state={run.python.state} tooltip={statusTooltip(run.python, text)} />
          ) : null}
          <ResetPlotButton onReset={onResetPlot} />
        </>
      }
      endContent={<ProjectPanel session={projects} state={projectState} />}
    />
  );
}
