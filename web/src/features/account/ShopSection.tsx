// Buying lessons in the account: the packages, the dialog of a purchase and the student's own
// payments. Nothing at all while the school takes no payments.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useCallback, useEffect, useRef, useState } from "react";
import type { JSX, RefObject } from "react";
import { useSearchParams } from "react-router";

import { needsEmail, newPaymentKey } from "../../core/account.ts";
import type { Payment, PaymentMethod, Shop, ShopPackage, createAccountApi } from "../../core/account.ts";
import { validEmail } from "../../core/auth.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import {
  formatMoney,
  fullPackageName,
  methodName,
  packageName,
  refusalText,
  statusText,
} from "./payment-text.ts";
import { PaymentWatch } from "./PaymentWatch.tsx";
import type { PaymentRow, ShopViewProps } from "./views/contract.ts";
import { MyPaymentsView } from "./views/MyPaymentsView.tsx";
import { PurchaseView } from "./views/PurchaseView.tsx";
import { ShopFrameView } from "./views/ShopFrameView.tsx";
import { ShopView } from "./views/ShopView.tsx";

/** The address the provider's page comes back to names the payment here. */
const RETURNED = "payment";

/** The shape the server asks of an address; the provider is the one who writes to it. */

type Api = ReturnType<typeof createAccountApi>;

/** What was last tried to buy, and with which key. */
export interface Attempt {
  packageId: number;
  method: PaymentMethod;
  key: string;
}

type OpenDialog =
  | { step: "buy"; pkg: ShopPackage; method: PaymentMethod }
  | { step: "payment"; publicId: string; known: Payment | undefined; priceWas?: string };

export interface ShopSectionProps {
  /** Keep it stable. */
  api: Api;
  /** A payment turned out paid: the balance has changed. Keep it stable. */
  onPaid: () => void;
  /** Kept by the caller, so that it outlives this block. */
  attemptRef: RefObject<Attempt | null>;
}

export function ShopSection({ api, onPaid, attemptRef }: ShopSectionProps): JSX.Element | null {
  const { text } = useLocale();
  const shop = useRemote(api.shop);
  // Reading the packages again may fail, and then a payment on the screen must stay there
  const [last, setLast] = useState<Shop | null>(null);
  const read = shop.state.status === "ready" ? shop.state.data : null;
  if (read && read !== last) {
    setLast(read);
  }
  const shown = read ?? last;

  if (shown) {
    return shown.methods.length === 0 ? null : (
      <Purchases api={api} shop={shown} reloadShop={shop.refresh} onPaid={onPaid} attemptRef={attemptRef} />
    );
  }
  if (shop.state.status === "loading") {
    return null;
  }
  return (
    <Banner
      role="alert"
      status="error"
      title={text.shopLoadFailed}
      endContent={<Button label={text.shopReload} clickAction={shop.refresh} />}
    />
  );
}

function Purchases({
  api,
  shop,
  reloadShop,
  onPaid,
  attemptRef,
}: ShopSectionProps & { shop: Shop; reloadShop: () => Promise<void> }): JSX.Element {
  const { locale, text } = useLocale();
  const history = useRemote(api.payments);
  const refreshHistory = history.refresh;
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<OpenDialog | null>(() => {
    const returned = params.get(RETURNED);
    return returned ? { step: "payment", publicId: returned, known: undefined } : null;
  });
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // A second click may arrive before the button is drawn as busy
  const sending = useRef(false);
  // False once the student has left the section: an answer that comes later is not shown
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);
  // `attemptRef` is the last attempt without a payment on the screen: the same choice again goes with
  // its key, until a payment is opened from the list or finishes

  const close = (): void => {
    // The answer on its way decides what comes next
    if (sending.current) {
      return;
    }
    setDialog(null);
    if (params.has(RETURNED)) {
      setParams(
        (current) => {
          current.delete(RETURNED);
          return current;
        },
        { replace: true },
      );
    }
    void refreshHistory();
  };

  const choose = (pkg: ShopPackage, method: PaymentMethod): void => {
    setError("");
    setDialog({ step: "buy", pkg, method });
  };

  const buy = async (pkg: ShopPackage, method: PaymentMethod): Promise<void> => {
    if (sending.current) {
      return;
    }
    setError("");
    const address = email.trim();
    if (needsEmail(method) && !validEmail(address)) {
      setError(text.payEmailInvalid);
      return;
    }
    const last = attemptRef.current;
    const repeated = last?.packageId === pkg.id && last.method === method;
    let key = repeated ? last.key : newPaymentKey();
    attemptRef.current = { packageId: pkg.id, method, key };
    sending.current = true;
    setBusy(true);
    try {
      const body = { package_id: pkg.id, method, ...(needsEmail(method) ? { payer_email: address } : {}) };
      let started = await api.startPayment(body, key);
      // Nothing of the answer has been shown: the attempt keeps its key, so that the same purchase
      // gives the same payment, and nobody is taken from another page to the provider's
      if (!onScreen.current) {
        return;
      }
      // The key of the lost attempt brought back a payment that is already over: this is a new purchase
      if (repeated && !("code" in started) && started.payment.status !== "pending") {
        key = newPaymentKey();
        attemptRef.current = { packageId: pkg.id, method, key };
        started = await api.startPayment(body, key);
        if (!onScreen.current) {
          return;
        }
      }
      if ("code" in started) {
        setError(refusalText(started.code, text));
        if (started.code === "payment_key_reused" || started.code === "package_not_found") {
          attemptRef.current = null;
        }
        if (started.code === "package_not_found") {
          void reloadShop();
        }
      } else if (started.payment.status === "pending" && !started.payment.checkout) {
        // The provider has not answered yet: the same key asks it again
        setError(text.payUnavailable);
      } else {
        const { payment } = started;
        attemptRef.current = null;
        // Nobody is sent to pay a sum they have not seen: then the link is theirs to press
        const changed = payment.amount_cents !== pkg.price_cents;
        setDialog({
          step: "payment",
          publicId: payment.public_id,
          known: payment,
          ...(changed ? { priceWas: formatMoney(pkg.price_cents, pkg.currency) } : {}),
        });
        void refreshHistory();
        if (changed) {
          void reloadShop();
        } else if (payment.checkout?.kind === "redirect") {
          window.location.assign(payment.checkout.url);
        }
      }
    } catch {
      setError(text.payNetwork);
    }
    sending.current = false;
    setBusy(false);
  };

  const settled = useCallback(
    (status: Payment["status"]) => {
      attemptRef.current = null;
      void refreshHistory();
      if (status === "paid") {
        onPaid();
      }
    },
    [refreshHistory, onPaid, attemptRef],
  );

  // A payment does not name its package: the same kind and number of lessons is the same offer
  const retryFor = (payment: Payment): (() => void) | undefined => {
    const pkg = shop.packages.find(
      (item) => item.lesson_kind === payment.lesson_kind && item.lessons === payment.lessons,
    );
    if (!pkg) {
      return undefined;
    }
    const method = shop.methods.includes(payment.method) ? payment.method : shop.methods[0]!;
    return () => choose(pkg, method);
  };

  const resume = (payment: Payment): (() => void) | undefined => {
    const { checkout } = payment;
    if (payment.status !== "pending" || !checkout) {
      return undefined;
    }
    return () => {
      attemptRef.current = null;
      setDialog({ step: "payment", publicId: payment.public_id, known: payment });
      if (checkout.kind === "redirect") {
        window.location.assign(checkout.url);
      }
    };
  };

  const groups: ShopViewProps["groups"] = (["group", "individual"] as const)
    .map((kind) => ({
      kind,
      items: shop.packages
        .filter((pkg) => pkg.lesson_kind === kind)
        .map((pkg) => ({
          id: pkg.id,
          name: packageName(pkg, locale, text),
          price: formatMoney(pkg.price_cents, pkg.currency),
          perLesson: fillIn(text.shopPerLesson, {
            price: formatMoney(Math.round(pkg.price_cents / pkg.lessons), pkg.currency),
          }),
        })),
    }))
    .filter((group) => group.items.length > 0);

  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
  const row = (payment: Payment): PaymentRow => ({
    id: payment.public_id,
    name: fullPackageName(payment, locale, text),
    details: [
      formatMoney(payment.amount_cents, payment.currency),
      methodName(payment.method, text),
      date.format(new Date(payment.created_at)),
    ].join(" · "),
    status: statusText(payment.status, text),
    resume: resume(payment),
  });

  return (
    <ShopFrameView
      closeDialog={close}
      dialog={
        !dialog ? null : dialog.step === "buy" ? (
          <PurchaseView
            name={fullPackageName(dialog.pkg, locale, text)}
            price={formatMoney(dialog.pkg.price_cents, dialog.pkg.currency)}
            methods={shop.methods}
            method={dialog.method}
            chooseMethod={(method) => choose(dialog.pkg, method)}
            email={email}
            changeEmail={(value) => {
              setEmail(value);
              setError("");
            }}
            error={error}
            busy={busy}
            submit={() => void buy(dialog.pkg, dialog.method)}
            close={close}
          />
        ) : (
          <PaymentWatch
            key={dialog.publicId}
            publicId={dialog.publicId}
            known={dialog.known}
            priceWas={dialog.priceWas}
            load={api.payment}
            onSettled={settled}
            retryFor={retryFor}
          />
        )
      }
    >
      <ShopView
        groups={groups}
        buy={(packageId) => {
          const pkg = shop.packages.find((item) => item.id === packageId)!;
          choose(pkg, shop.methods[0]!);
        }}
      />
      {history.state.status === "ready" ? (
        <MyPaymentsView status="ready" rows={history.state.data.map(row)} />
      ) : history.state.status === "failed" ? (
        <MyPaymentsView status="failed" retry={history.refresh} />
      ) : null}
    </ShopFrameView>
  );
}
