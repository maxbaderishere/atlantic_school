// The form of the password.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { TextInput } from "@astryxdesign/core/TextInput";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { PasswordViewProps } from "./contract.ts";

export function PasswordView({
  current,
  next,
  confirmation,
  change,
  error,
  isSaved,
  isBusy,
  submit,
}: PasswordViewProps): JSX.Element {
  const text = useText();
  return (
    <form
      aria-label={text.accountChangePassword}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <VStack gap={4}>
        <TextInput
          htmlName="current_password"
          type="password"
          size="lg"
          autoComplete="current-password"
          label={text.accountCurrentPassword}
          value={current}
          onChange={(value) => change("current", value)}
          isDisabled={isBusy}
        />
        <TextInput
          htmlName="new_password"
          type="password"
          size="lg"
          autoComplete="new-password"
          label={text.accountNewPassword}
          description={text.passwordHint}
          value={next}
          onChange={(value) => change("next", value)}
          isDisabled={isBusy}
        />
        <TextInput
          htmlName="confirm_password"
          type="password"
          size="lg"
          autoComplete="new-password"
          label={text.accountConfirmPassword}
          value={confirmation}
          onChange={(value) => change("confirmation", value)}
          isDisabled={isBusy}
        />
        {error ? <Banner role="alert" status="error" title={error} /> : null}
        {isSaved ? <Banner role="status" status="success" title={text.accountPasswordSaved} /> : null}
        <HStack>
          <Button
            type="submit"
            variant="run"
            size="lg"
            width="100%"
            label={text.accountSavePassword}
            isLoading={isBusy}
          />
        </HStack>
      </VStack>
    </form>
  );
}
