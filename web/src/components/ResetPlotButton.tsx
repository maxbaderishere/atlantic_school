// "Clear plot" (an eraser icon; the words are its tooltip and accessible name): asks first, then puts the student's plot in the Minecraft world back the way it was
// given out (POST /api/plot/reset). The answer comes once the plot is clear, in a few seconds.
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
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
    if (err.code === "too_many_requests") {
      return fillIn(text.plotClearWait, { seconds: err.retryAfter ?? 30 });
    }
  }
  const message = (err as { message?: string } | null | undefined)?.message ?? String(err);
  return fillIn(text.plotClearFailed, { error: message });
}

export function ResetPlotButton({ onReset }: ResetPlotButtonProps): JSX.Element {
  const text = useText();
  const showToast = useToast();
  const [isAsking, setAsking] = useState(false);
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
      setAsking(false);
    }
  }

  return (
    <>
      <Button
        label={text.clearPlot}
        variant="secondary"
        icon={<Icon icon={Eraser} />}
        isIconOnly
        tooltip={text.clearPlot}
        isLoading={isResetting}
        onClick={() => setAsking(true)}
      />
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={(open) => {
          // the reset cannot be called off once it started
          if (!isResetting) setAsking(open);
        }}
        title={text.clearPlotTitle}
        description={text.clearPlotDescription}
        actionLabel={text.clearPlotAction}
        cancelLabel={text.cancel}
        isActionLoading={isResetting}
        onAction={() => void reset()}
      />
    </>
  );
}
