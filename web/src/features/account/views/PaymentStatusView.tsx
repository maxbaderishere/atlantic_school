// One payment: how to pay it while it waits, then what became of it.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import { formatTime } from "../../../core/shared/schedule-dates.ts";
import { fillIn } from "../../../core/shared/ui-text.ts";
import { useLocale } from "../../../shared/i18n.tsx";
import { formatMoney, fullPackageName, statusText } from "../payment-text.ts";
import type { PaymentStatusViewProps } from "./contract.ts";
import { QrCodeView } from "./QrCodeView.tsx";

export function PaymentStatusView(props: PaymentStatusViewProps): JSX.Element {
  const { locale, text } = useLocale();
  const { payment } = props;
  const checkout = payment?.status === "pending" ? payment.checkout : null;

  const body = (): JSX.Element => {
    if (props.missing) {
      return <Text>{text.payNotFound}</Text>;
    }
    if (!payment) {
      return <Spinner label={text.panelLoading} />;
    }
    return (
      <VStack gap={3}>
        <HStack gap={3} hAlign="between" wrap="wrap">
          <Text weight="semibold">{fullPackageName(payment, locale, text)}</Text>
          <Text weight="semibold">{formatMoney(payment.amount_cents, payment.currency)}</Text>
        </HStack>
        {payment.status === "pending" && props.priceWas ? (
          <Banner
            role="alert"
            status="warning"
            title={fillIn(text.payPriceChanged, {
              old: props.priceWas,
              price: formatMoney(payment.amount_cents, payment.currency),
            })}
          />
        ) : null}
        <Text weight="semibold" role="status">
          {payment.status === "pending" ? text.payWaiting : statusText(payment.status, text)}
        </Text>
        {payment.status === "paid" ? <Text>{text.payPaidHint}</Text> : null}
        {checkout?.kind === "redirect" ? <Link href={checkout.url}>{text.payOpenPage}</Link> : null}
        {checkout?.kind === "pix" && props.codeOver ? <Text>{text.payCodeOver}</Text> : null}
        {checkout?.kind === "pix" && !props.codeOver ? (
          <VStack gap={3}>
            <QrCodeView value={checkout.copy_paste} label={text.payQr} />
            <VStack gap={1}>
              <Text type="supporting" color="secondary">
                {text.payCode}
              </Text>
              <Text style={{ overflowWrap: "anywhere", userSelect: "all" }}>{checkout.copy_paste}</Text>
            </VStack>
            <Button label={text.payCopy} onClick={() => props.copy(checkout.copy_paste)} />
            {props.copied === "no" ? null : (
              <Text type="supporting">{props.copied === "yes" ? text.payCopied : text.payCopyFailed}</Text>
            )}
            <Text type="supporting" color="secondary">
              {fillIn(text.payUntil, { time: formatTime(new Date(checkout.expires_at)) })}
            </Text>
          </VStack>
        ) : null}
      </VStack>
    );
  };

  return (
    <VStack gap={3}>
      {body()}
      {props.offline ? <Banner status="warning" title={text.payNoConnection} /> : null}
      {props.retry ? (
        <HStack gap={2} hAlign="end">
          <Button label={text.tryAgain} variant="primary" onClick={props.retry} />
        </HStack>
      ) : null}
    </VStack>
  );
}
