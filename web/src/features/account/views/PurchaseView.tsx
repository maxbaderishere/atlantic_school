// The choice of how to pay for a package.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { needsEmail } from "../../../core/account.ts";
import type { PaymentMethod } from "../../../core/account.ts";
import { useText } from "../../../shared/i18n.tsx";
import { methodName } from "../payment-text.ts";
import type { PurchaseViewProps } from "./contract.ts";

export function PurchaseView(props: PurchaseViewProps): JSX.Element {
  const text = useText();
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        props.submit();
      }}
    >
      <VStack gap={3}>
        <HStack gap={3} hAlign="between" wrap="wrap">
          <Text weight="semibold">{props.name}</Text>
          <Text weight="semibold">{props.price}</Text>
        </HStack>
        <RadioList
          label={text.payMethod}
          value={props.method}
          isDisabled={props.busy}
          onChange={(value) => props.chooseMethod(value as PaymentMethod)}
        >
          {props.methods.map((method) => (
            <RadioListItem key={method} value={method} label={methodName(method, text)} />
          ))}
        </RadioList>
        {needsEmail(props.method) ? (
          <TextInput
            type="email"
            label={text.payEmail}
            description={text.payEmailHint}
            autoComplete="email"
            value={props.email}
            isDisabled={props.busy}
            onChange={props.changeEmail}
          />
        ) : null}
        {props.error ? <Banner role="alert" status="error" title={props.error} /> : null}
        <HStack gap={2} hAlign="end">
          <Button label={text.cancel} variant="ghost" isDisabled={props.busy} onClick={props.close} />
          <Button type="submit" variant="primary" label={text.paySubmit} isLoading={props.busy} />
        </HStack>
      </VStack>
    </form>
  );
}
