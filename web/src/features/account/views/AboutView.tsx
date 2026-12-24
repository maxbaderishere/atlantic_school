// "About me": what the family told, or the form to change it.
import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import type { JSX } from "react";

import { Sheet } from "../../../components/Sheet.tsx";
import { fillIn } from "../../../core/shared/ui-text.ts";
import { useText } from "../../../shared/i18n.tsx";
import type { AboutViewProps } from "./contract.ts";
import { ProfileHeading, ProfileRow, ProfileValue, SavedNote } from "./ProfileRow.tsx";
import { useReturnFocus } from "./use-return-focus.ts";

export function AboutView({ facts, isFilled, isSaved, open, form }: AboutViewProps): JSX.Element {
  const text = useText();
  const refOf = useReturnFocus(form ? "about" : null);
  const action = isFilled ? text.profileChange : text.profileFill;
  return (
    <Sheet>
      <VStack gap={4}>
        <HStack justify="between" align="center" gap={4} style={{ minHeight: "var(--spacing-10)" }}>
          <ProfileHeading>{text.aboutTitle}</ProfileHeading>
          {form ? null : (
            <Button
              ref={refOf("about")}
              label={action}
              aria-label={fillIn(text.profileActionOf, { action, what: text.aboutTitle })}
              size="lg"
              onClick={open}
            />
          )}
        </HStack>
        {form ?? (
          <>
            {facts.map((fact) => (
              <ProfileRow key={fact.label} label={fact.label}>
                <ProfileValue value={fact.value} empty={fact.empty} />
              </ProfileRow>
            ))}
            {isSaved ? <SavedNote>{text.saved}</SavedNote> : null}
          </>
        )}
      </VStack>
    </Sheet>
  );
}
