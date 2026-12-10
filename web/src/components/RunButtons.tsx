// Start and Stop side by side: Start is green, Stop is red (the `run` and `stop` button variants
// of the school theme). Each stays in its place; only the one that can act now is enabled.
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import type { JSX } from "react";

import { useText } from "../shared/i18n.tsx";

export interface RunButtonsProps {
  canRun: boolean;
  /** Python is still loading: Start shows a spinner in its own colour, not a grey disabled button. */
  preparing?: boolean;
  /** Nothing runs, or Stop was already asked for. */
  stopDisabled: boolean;
  onRun: () => void;
  onStop: () => void;
}

export function RunButtons({
  canRun,
  preparing = false,
  stopDisabled,
  onRun,
  onStop,
}: RunButtonsProps): JSX.Element {
  const text = useText();
  return (
    <>
      <Button
        label={text.run}
        variant="run"
        icon={<Icon icon={PlayIcon} />}
        isLoading={preparing}
        isDisabled={!canRun && !preparing}
        onClick={onRun}
      />
      <Button
        label={text.stop}
        variant="stop"
        icon={<Icon icon={StopIcon} />}
        isDisabled={stopDisabled}
        onClick={onStop}
      />
    </>
  );
}
