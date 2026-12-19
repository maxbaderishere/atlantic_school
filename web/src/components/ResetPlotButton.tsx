// "Clear plot" button: resets the student's Minecraft plot immediately with toast feedback.
import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Icon } from "@astryxdesign/core/Icon";
import { useToast } from "@astryxdesign/core/Toast";
import { Eraser } from "lucide-react";
import { useState } from "react";
import type { JSX } from "react";

import { PlotApiError } from "../core/shared/plot-api.ts";
import { fillIn } from "../core/shared/ui-text.ts";
import type { UiText } from "../core/shared/ui-text.ts";
import { useText } from "../shared/i18n.tsx";

export interface ResetPlotButtonProps {
  /** Stops the student's program and resets the plot; rejects with a PlotApiError. */
  onReset: () => Promise<void>;
}

/** What went wrong, in the student's words. */
function describe(err: unknown, text: UiText): string {
  if (err instanceof PlotApiError) {
    if (err.code === "no_plot") return text.plotClearNoPlot;
    if (err.code === "player_not_found") return text.plotClearOffline;
    if (err.code === "too_many_requests") {
      return fillIn(text.plotClearWait, { seconds: err.retryAfter ?? 30 });
    }
  }
  const message = (err as { message?: string } | null | undefined)?.message ?? String(err);
  return fillIn(text.plotClearFailed, { error: message });
}

export function ResetPlotButton({ onReset }: ResetPlotButtonProps): JSX.Element {
  const text = useText();
  const compact = useMediaQuery("(max-width: 64rem)");
  const showToast = useToast();
  const [isResetting, setResetting] = useState(false);

  async function reset(): Promise<void> {
    setResetting(true);
    try {
      await onReset();
      showToast({ body: text.plotCleared });
    } catch (err) {
      showToast({ body: describe(err, text), type: "error" });
    } finally {
      setResetting(false);
    }
  }

  return (
    <Button
      label={text.clearPlot}
      variant="studio"
      size="lg"
      icon={<Icon icon={Eraser} size="md" />}
      isIconOnly={compact}
      tooltip={compact ? text.clearPlot : undefined}
      isLoading={isResetting}
      onClick={() => void reset()}
    />
  );
}
