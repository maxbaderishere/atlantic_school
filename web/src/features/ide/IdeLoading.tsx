// The card in the middle of the IDE while it is not ready: a spinner and "Loading" with dots that
// count . → .. → ..., or, when Python (or the editor) failed to start, why and a Reload button.
// Ide puts it over itself and blocks the IDE under it; this component only draws the card.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { VStack } from "@astryxdesign/core/Layout";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Heading, Text } from "@astryxdesign/core/Text";
import { MediaTheme } from "@astryxdesign/core/theme";
import { useEffect, useState } from "react";
import type { JSX } from "react";

import { useText } from "../../shared/i18n.tsx";
import { statusTooltip } from "./run-session.ts";
import type { PythonState } from "./run-session.ts";

/** How often one more dot appears. */
export const DOT_INTERVAL_MS = 500;
/** Takes the place of a dot without showing it. */
const HIDDEN = { visibility: "hidden" } as const;
/** About 512×512, smaller on a small screen. */
const CARD_SIZE = 512;

export interface IdeLoadingProps {
  /** "loading" or "error"; Ide does not show the card once Python is ready. */
  python: PythonState;
  onReload: () => void;
}

/** 1, 2, 3, 1, 2, 3… while it is mounted. */
function useDotCount(): number {
  const [count, setCount] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => setCount((n) => (n % 3) + 1), DOT_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);
  return count;
}

function Loading(): JSX.Element {
  const text = useText();
  const dots = useDotCount();
  return (
    <VStack gap={6} hAlign="center">
      <Spinner size="xl" aria-label={text.ideLoading} />
      {/* The dots are for the eye; a screen reader hears "Loading" once, not every half second.
          Three dots always take their place, the ones not shown yet hidden, and three hidden dots
          stand before the word too: the line keeps its width, so the word stays still in the
          middle and only the dots appear. */}
      <Heading level={2} justify="center" aria-hidden>
        <Text type="inherit" style={HIDDEN}>
          ...
        </Text>
        {text.ideLoading}
        <Text type="inherit">{".".repeat(dots)}</Text>
        <Text type="inherit" style={HIDDEN}>
          {".".repeat(3 - dots)}
        </Text>
      </Heading>
    </VStack>
  );
}

function Failed({ python, onReload }: IdeLoadingProps): JSX.Element {
  const text = useText();
  return (
    <VStack gap={4} hAlign="center">
      <Heading level={2}>{text.ideLoadFailed}</Heading>
      <Text color="secondary" justify="center">
        {statusTooltip(python, text)}
      </Text>
      <Button label={text.reloadPage} variant="primary" onClick={onReload} />
    </VStack>
  );
}

export function IdeLoading({ python, onReload }: IdeLoadingProps): JSX.Element {
  const text = useText();
  const failed = python.state === "error";
  return (
    // Light text on the dark card in either colour mode of the page
    <MediaTheme mode="dark">
      <Card
        variant="loading"
        width={CARD_SIZE}
        height={CARD_SIZE}
        maxWidth="90%"
        elevation="none"
        role={failed ? "alert" : "status"}
        aria-label={failed ? text.ideLoadFailed : text.ideLoading}
      >
        <Center axis="both" height="100%" padding={6}>
          {failed ? <Failed python={python} onReload={onReload} /> : <Loading />}
        </Center>
      </Card>
    </MediaTheme>
  );
}
