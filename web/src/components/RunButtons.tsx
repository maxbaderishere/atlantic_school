// Start and Stop side by side with solid icons: Start is emerald, Stop is redstone.
import { PlayIcon, StopIcon } from "@heroicons/react/24/solid";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import type { JSX } from "react";

import { useText } from "../shared/i18n.tsx";

export interface RunButtonsProps {
  canRun: boolean;
  /** Python is still loading or the player is being checked: Start shows a spinner in its own colour, not a grey disabled button. */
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
    <HStack gap={1.5} align="center">
      <Button
        label={text.run}
        variant="run"
        size="sm"
        icon={<Icon icon={PlayIcon} size="xsm" />}
        isLoading={preparing}
        isDisabled={!canRun && !preparing}
        onClick={onRun}
      />
      <Button
        label={text.stop}
        variant="stop"
        size="sm"
        icon={<Icon icon={StopIcon} size="xsm" />}
        isDisabled={stopDisabled}
        onClick={onStop}
      />
    </HStack>
  );
}
