// Studio loading / error overlay card shown centered over the blocked IDE until Python and the editor are ready.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Icon } from "@astryxdesign/core/Icon";
import { VStack } from "@astryxdesign/core/Layout";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Heading, Text } from "@astryxdesign/core/Text";
import { MediaTheme } from "@astryxdesign/core/theme";
import { ArrowPathIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import type { JSX } from "react";

import { SchoolMark } from "../../components/SchoolLogo.tsx";
import { useText } from "../../shared/i18n.tsx";
import { statusTooltip } from "./run-session.ts";
import type { PythonState } from "./run-session.ts";

/** How often one more dot appears. */
export const DOT_INTERVAL_MS = 500;
/** Takes the place of a dot without showing it. */
const HIDDEN = { visibility: "hidden" } as const;
const CARD_WIDTH = 440;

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
    <VStack gap={5} hAlign="center" width="100%">
      <SchoolMark />
      <Spinner size="xl" aria-label={text.ideLoading} />
      {/* The dots are for the eye; a screen reader hears "Loading" once, not every half second.
          Three dots always take their place, and three hidden ones stand before the word too, so the
          word stays still in the middle and only the dots appear. */}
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
      <Icon icon={ExclamationTriangleIcon} color="error" size="lg" />
      <Heading level={2} justify="center">
        {text.ideLoadFailed}
      </Heading>
      <Text color="secondary" justify="center">
        {statusTooltip(python, text)}
      </Text>
      <Button
        label={text.reloadPage}
        variant="primary"
        icon={<Icon icon={ArrowPathIcon} size="sm" />}
        onClick={onReload}
      />
    </VStack>
  );
}

export function IdeLoading({ python, onReload }: IdeLoadingProps): JSX.Element {
  const text = useText();
  const failed = python.state === "error";
  return (
    <MediaTheme mode="dark">
      <Card
        variant="loading"
        width={CARD_WIDTH}
        maxWidth="90%"
        elevation="high"
        role={failed ? "alert" : "status"}
        aria-label={failed ? text.ideLoadFailed : text.ideLoading}
      >
        <Center axis="both" padding={8}>
          {failed ? <Failed python={python} onReload={onReload} /> : <Loading />}
        </Center>
      </Card>
    </MediaTheme>
  );
}
