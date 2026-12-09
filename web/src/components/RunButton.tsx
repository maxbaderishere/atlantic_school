// One button for Start and Stop: the same place and the same element, so the focus stays on it.
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import type { JSX } from "react";

import { useText } from "../shared/i18n.tsx";

export interface RunButtonProps {
  canRun: boolean;
  /** Python is still loading: Start shows a spinner in its own colour, not a grey disabled button. */
  preparing?: boolean;
  running: boolean;
  stopDisabled: boolean;
  onRun: () => void;
  onStop: () => void;
}

export function RunButton({
  canRun,
  preparing = false,
  running,
  stopDisabled,
  onRun,
  onStop,
}: RunButtonProps): JSX.Element {
  const text = useText();
  if (running) {
    return (
      <Button
        label={text.stop}
        variant="destructive"
        icon={<Icon icon={StopIcon} />}
        isDisabled={stopDisabled}
        onClick={onStop}
      />
    );
  }
  return (
    <Button
      label={text.run}
      variant="primary"
      icon={<Icon icon={PlayIcon} />}
      isLoading={preparing}
      isDisabled={!canRun && !preparing}
      onClick={onRun}
    />
  );
}
