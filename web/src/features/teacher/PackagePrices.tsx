// The packages of lessons: the price of each and whether it is on sale.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Switch } from "@astryxdesign/core/Switch";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";

import type { AdminPackage, createSalesApi, PackageUpdate } from "../../core/account.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { fullPackageName } from "../account/payment-text.ts";
import { describePanelError } from "./panel-errors.ts";
import { parsePrice, priceInput } from "./price.ts";
import { RemoteView } from "./RemoteView.tsx";
import { useRemote } from "./use-remote.ts";

type SalesApi = ReturnType<typeof createSalesApi>;

function PackageForm({
  item,
  api,
  onChanged,
}: {
  item: AdminPackage;
  api: SalesApi;
  onChanged: (changed: AdminPackage) => void;
}): JSX.Element {
  const { text, locale } = useLocale();
  const [price, setPrice] = useState(() => priceInput(item.price_cents));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  // A second click may arrive before the button is drawn as busy
  const sending = useRef(false);
  const name = fullPackageName(item, locale, text);

  const send = async (changes: PackageUpdate): Promise<void> => {
    if (sending.current) {
      return;
    }
    sending.current = true;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const changed = await api.changePackage(item.id, changes);
      onChanged(changed);
      if (changes.price_cents !== undefined) {
        setPrice(priceInput(changed.price_cents));
      }
      setSaved(true);
    } catch (err) {
      setError(describePanelError(err, text));
    }
    sending.current = false;
    setBusy(false);
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const cents = parsePrice(price);
    if (cents === null) {
      setSaved(false);
      setError(text.sellPriceInvalid);
      return;
    }
    void send({ price_cents: cents });
  };

  return (
    <form aria-label={name} onSubmit={submit}>
      <VStack gap={2}>
        <Text weight="semibold">{name}</Text>
        <HStack gap={3} vAlign="end" wrap="wrap">
          <TextInput
            label={text.sellPrice}
            autoComplete="off"
            value={price}
            isDisabled={busy}
            onChange={(value) => {
              setPrice(value);
              setError("");
              setSaved(false);
            }}
          />
          <Button type="submit" label={text.save} isLoading={busy} />
          <Switch
            label={text.sellOnSale}
            value={item.is_active}
            isDisabled={busy}
            onChange={(on) => void send({ is_active: on })}
          />
        </HStack>
        {error ? <Banner role="alert" status="error" title={error} /> : null}
        <Text size="sm" color="secondary" role="status">
          {saved ? text.sellSaved : ""}
        </Text>
      </VStack>
    </form>
  );
}

export function PackagePrices({ api }: { api: SalesApi }): JSX.Element {
  const { text } = useLocale();
  const load = useCallback(() => api.packages(), [api]);
  const { state, reload, update } = useRemote(load);
  const replace = (changed: AdminPackage): void =>
    update((items) => items.map((item) => (item.id === changed.id ? changed : item)));

  return (
    <VStack gap={3}>
      <Heading level={2}>{text.sellPackages}</Heading>
      <Text size="sm" color="secondary">
        {text.sellPriceHint}
      </Text>
      <RemoteView state={state} reload={reload}>
        {(items) => (
          <VStack gap={3}>
            {items.map((item) => (
              <PackageForm key={item.id} item={item} api={api} onChanged={replace} />
            ))}
          </VStack>
        )}
      </RemoteView>
    </VStack>
  );
}
