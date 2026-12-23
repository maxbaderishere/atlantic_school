// Everyone's payments, the newest first, a page at a time; a paid one can be refunded.
// A payment is a column of lines, not a table row: a phone shows every name and sum whole.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Heading, Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useMemo, useRef, useState } from "react";
import type { JSX } from "react";

import { PAYMENTS_PAGE } from "../../core/account.ts";
import type { AdminPayment, createSalesApi } from "../../core/account.ts";
import { personLabel } from "../../core/shared/panel-api.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { formatMoney, fullPackageName, methodName, statusText } from "../account/payment-text.ts";
import { describePanelError } from "./panel-errors.ts";
import { RefundDialog } from "./RefundDialog.tsx";
import { RemoteView } from "./RemoteView.tsx";
import { useRemote } from "./use-remote.ts";

interface Loaded {
  items: AdminPayment[];
  /** The server may have older ones. */
  more: boolean;
}

export function PaymentList({ api }: { api: ReturnType<typeof createSalesApi> }): JSX.Element {
  const { text, locale } = useLocale();
  // How many are on the screen: loading again brings back as many
  const shown = useRef(0);
  const load = useCallback(async (): Promise<Loaded> => {
    let items: AdminPayment[] = [];
    let more: boolean;
    do {
      const page = await api.payments(items.at(-1)?.id);
      items = [...items, ...page];
      more = page.length === PAYMENTS_PAGE;
    } while (more && items.length < shown.current);
    shown.current = items.length;
    return { items, more };
  }, [api]);
  const { state, reload, refresh, update } = useRemote(load);
  const [refunding, setRefunding] = useState<AdminPayment | null>(null);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const asking = useRef(false);

  const date = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    [locale],
  );

  const showMore = async (before: number): Promise<void> => {
    if (asking.current) {
      return;
    }
    asking.current = true;
    setLoadingMore(true);
    setProblem("");
    try {
      const page = await api.payments(before);
      shown.current += page.length;
      update(({ items }) => ({ items: [...items, ...page], more: page.length === PAYMENTS_PAGE }));
    } catch (err) {
      setProblem(describePanelError(err, text));
    }
    asking.current = false;
    setLoadingMore(false);
  };

  const replace = (changed: AdminPayment): void =>
    update(({ items, more }) => ({
      items: items.map((item) => (item.id === changed.id ? changed : item)),
      more,
    }));

  return (
    <VStack gap={3}>
      <Heading level={2}>{text.sellPayments}</Heading>
      {notice ? <Banner role="alert" status="warning" title={notice} /> : null}
      <RemoteView state={state} reload={reload} failedText={text.sellMoreFailed}>
        {({ items, more }) =>
          items.length === 0 ? (
            <EmptyState title={text.sellNoPayments} isCompact />
          ) : (
            <VStack gap={3}>
              <List hasDividers>
                {items.map((payment) => (
                  <ListItem
                    key={payment.id}
                    // nodes, not strings: a string is cut to one line, and a phone shows too little of it
                    label={
                      <VStack gap={1} hAlign="start">
                        <Text weight="semibold">{personLabel(payment.student)}</Text>
                        <Text>{fullPackageName(payment, locale, text)}</Text>
                        <HStack gap={2} wrap="wrap">
                          <Text weight="semibold">{formatMoney(payment.amount_cents, payment.currency)}</Text>
                          <Text>{statusText(payment.status, text)}</Text>
                        </HStack>
                        <Text size="sm" color="secondary">
                          {`${methodName(payment.method, text)} · ${date.format(new Date(payment.created_at))}`}
                        </Text>
                        {payment.status === "paid" ? (
                          <Button
                            size="sm"
                            label={text.sellRefund}
                            onClick={() => {
                              setNotice("");
                              setRefunding(payment);
                            }}
                          />
                        ) : null}
                      </VStack>
                    }
                  />
                ))}
              </List>
              {problem ? <Banner role="alert" status="error" title={problem} /> : null}
              {more ? (
                <HStack hAlign="center">
                  <Button
                    label={text.sellMore}
                    isLoading={loadingMore}
                    onClick={() => void showMore(items.at(-1)!.id)}
                  />
                </HStack>
              ) : null}
            </VStack>
          )
        }
      </RemoteView>
      {refunding ? (
        <RefundDialog
          payment={refunding}
          api={api}
          onClose={(failed) => {
            setRefunding(null);
            if (failed) {
              void refresh();
            }
          }}
          onRefunded={(refunded) => {
            replace(refunded);
            setRefunding(null);
          }}
          onNotPaid={(message) => {
            setRefunding(null);
            setNotice(message);
            void refresh();
          }}
        />
      ) : null}
    </VStack>
  );
}
