// IDE command bar: Run/Stop controls, plot reset, live Python runtime status indicator,
// lesson trigger, and active project menu.
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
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

  const statusVariant =
    run.python.state === "error"
      ? "error"
      : run.python.state === "loading"
        ? "warning"
        : run.running
          ? "accent"
          : "success";
  const statusText =
    run.python.state === "error"
      ? text.pythonStatusError
      : run.python.state === "loading"
        ? text.pythonStatusLoading
        : run.running
          ? text.pythonStatusRunning
          : text.pythonStatusReady;

  return (
    <Toolbar
      label={text.ideToolbar}
      variant="section"
      dividers={["bottom"]}
      size="sm"
      gap={3}
      startContent={
        <HStack gap={2} align="center">
          <RunButtons
            canRun={run.canRun}
            preparing={run.python.state === "loading"}
            stopDisabled={run.stopDisabled}
            onRun={onRun}
            onStop={onStop}
          />
          <ResetPlotButton onReset={onResetPlot} />
          <Divider orientation="vertical" />
          <HStack gap={1.5} align="center">
            <StatusDot
              variant={statusVariant}
              isPulsing={run.running || run.python.state === "loading"}
              label={statusText}
            />
            <Text type="supporting" color="secondary">
              {statusText}
            </Text>
          </HStack>
        </HStack>
      }
      endContent={
        <HStack gap={2} align="center">
          {lessonControl}
          <ProjectPanel session={projects} state={projectState} />
        </HStack>
      }
    />
  );
}
