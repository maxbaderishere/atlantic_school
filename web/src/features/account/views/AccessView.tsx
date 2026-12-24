// The data to sign in with: the email, the login and the password, each changed in its place.
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { VStack } from "@astryxdesign/core/Layout";
import { Fragment } from "react";
import type { JSX } from "react";

import { Sheet } from "../../../components/Sheet.tsx";
import { useText } from "../../../shared/i18n.tsx";
import { accessTexts } from "./access-texts.ts";
import type { AccessId, AccessViewProps } from "./contract.ts";
import { ProfileHeading, ProfileRow, ProfileValue, SavedNote } from "./ProfileRow.tsx";
import { useReturnFocus } from "./use-return-focus.ts";

const IDS: readonly AccessId[] = ["email", "username", "password"];
const DOTS = "••••••••";

export function AccessView({ values, saved, open, openId, form }: AccessViewProps): JSX.Element {
  const text = useText();
  const refOf = useReturnFocus(openId);
  return (
    <Sheet>
      <VStack gap={5}>
        <ProfileHeading>{text.accessTitle}</ProfileHeading>
        {IDS.map((id, index) => {
          const isEmpty = id === "email" && values.email === null;
          const words = accessTexts(id, isEmpty, text);
          return (
            <Fragment key={id}>
              {index > 0 ? <Divider /> : null}
              {id === openId ? (
                <ProfileRow label={words.title}>{form}</ProfileRow>
              ) : (
                <ProfileRow
                  label={words.title}
                  end={
                    <Button
                      ref={refOf(id)}
                      label={isEmpty ? text.profileAdd : text.profileChange}
                      aria-label={words.action}
                      size="lg"
                      onClick={() => open(id)}
                    />
                  }
                >
                  <ProfileValue value={id === "password" ? DOTS : values[id]} empty={text.notGivenEmail} />
                  {saved === id ? <SavedNote>{words.saved}</SavedNote> : null}
                </ProfileRow>
              )}
            </Fragment>
          );
        })}
      </VStack>
    </Sheet>
  );
}
