// The form of the email, the login or the password: the new value and the current password.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import type { JSX } from "react";

import { SecretInput } from "../../../components/SecretInput.tsx";
import { useText } from "../../../shared/i18n.tsx";
import { accessTexts } from "./access-texts.ts";
import type { AccessFormViewProps } from "./contract.ts";

export function AccessFormView(props: AccessFormViewProps): JSX.Element {
  const { id, rule, nextError, currentError, error, areShown, flipShown, isBusy } = props;
  const text = useText();
  const words = accessTexts(id, props.isFirst, text);
  const nextField = {
    label: words.next,
    value: props.next,
    onChange: props.changeNext,
    hasAutoFocus: true,
    isReadOnly: isBusy,
    status: nextError
      ? { type: "error" as const, message: nextError }
      : rule === "broken"
        ? { type: "error" as const, message: words.rule }
        : // The rule of an email is said only when it is broken
          rule === "kept" && id !== "email"
          ? { type: "success" as const, message: words.rule }
          : undefined,
  };

  return (
    <form
      aria-label={words.action}
      onSubmit={(event) => {
        event.preventDefault();
        props.submit();
      }}
      // The rules are checked by the page, in its own words
      noValidate
    >
      <VStack gap={4} maxWidth="24rem">
        <VStack gap={1}>
          {id === "password" ? (
            <SecretInput
              {...nextField}
              autoComplete="new-password"
              isShown={areShown}
              flipShown={flipShown}
            />
          ) : (
            <TextInput
              {...nextField}
              type={id === "email" ? "email" : "text"}
              size="lg"
              statusVariant="detached"
              autoComplete={id}
              autoCapitalize="none"
              hasAutoCorrect={false}
              hasSpellCheck={false}
            />
          )}
          {id !== "email" && !nextField.status ? (
            <Text type="supporting" color="secondary">
              {words.rule}
            </Text>
          ) : null}
        </VStack>
        <SecretInput
          label={text.accountCurrentPassword}
          value={props.current}
          onChange={props.changeCurrent}
          autoComplete="current-password"
          isReadOnly={isBusy}
          status={currentError ? { type: "error", message: currentError } : undefined}
          isShown={areShown}
          flipShown={flipShown}
        />
        <Text type="supporting" color="secondary">
          {words.note}
        </Text>
        {error ? <Banner role="alert" status="error" title={error} /> : null}
        <HStack gap={2} wrap="wrap">
          <Button type="submit" variant="primary" size="lg" label={words.save} isLoading={isBusy} />
          <Button variant="ghost" size="lg" label={text.cancel} isDisabled={isBusy} onClick={props.cancel} />
        </HStack>
      </VStack>
    </form>
  );
}
