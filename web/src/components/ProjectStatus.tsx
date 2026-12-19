// The save status of the open project in the IDE header: an icon and a word; a failed save says why on hover.
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { CloudCheck, CloudAlert, CloudUpload } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import type { CSSProperties, JSX } from "react";

import type { ProjectState } from "../core/shared/project-session.ts";
import { fillIn } from "../core/shared/ui-text.ts";
import { useText } from "../shared/i18n.tsx";
import { describeProjectError } from "./project-errors.ts";

const WARNING: CSSProperties = { color: "var(--color-text-warning)" };
const ERROR: CSSProperties = { color: "var(--color-text-error)" };

export function ProjectStatus({ state }: { state: ProjectState | null }): JSX.Element | null {
  const text = useText();
  if (state === null) {
    return null;
  }
  const labels = { saved: text.saved, changed: text.changed, saving: text.saving, error: text.notSaved };
  const label = state.project ? labels[state.status] : text.notSaved;
  const isError = state.status === "error";
  const isSaved = state.project !== null && state.status === "saved";

  const status = (
    <HStack gap={1.5} align="center">
      <Icon
        icon={isError ? CloudAlert : isSaved ? CloudCheck : CloudUpload}
        size="md"
        color={isError ? "error" : isSaved ? "secondary" : "warning"}
      />
      <Text
        weight="medium"
        color={isSaved ? "secondary" : undefined}
        style={isError ? ERROR : isSaved ? undefined : WARNING}
      >
        {label}
      </Text>
    </HStack>
  );
  return isError ? (
    <Tooltip content={fillIn(text.saveFailed, { error: describeProjectError(state.error, text) })}>
      {status}
    </Tooltip>
  ) : (
    status
  );
}
