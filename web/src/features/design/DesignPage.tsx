// /design, in development only: every state of the views of the account, drawn without a server and
// without signing in. `?screen=<name>` shows one screen.
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { JSX, ReactNode } from "react";
import { useSearchParams } from "react-router";

import { useLocale } from "../../shared/i18n.tsx";
import { AccountFrameView } from "../account/views/AccountFrameView.tsx";
import { AvatarPickerView } from "../account/views/AvatarPickerView.tsx";
import { BalanceView } from "../account/views/BalanceView.tsx";
import { accountFixtures, FIXTURES_MARK } from "../account/views/fixtures.ts";
import { HistoryView } from "../account/views/HistoryView.tsx";
import { LessonsFrame, LessonsView } from "../account/views/LessonsView.tsx";
import { MyPaymentsView } from "../account/views/MyPaymentsView.tsx";
import { OverviewView } from "../account/views/OverviewView.tsx";
import { PaymentStatusView } from "../account/views/PaymentStatusView.tsx";
import { PaymentsView } from "../account/views/PaymentsView.tsx";
import { ProgressView } from "../account/views/ProgressView.tsx";
import { PurchaseView } from "../account/views/PurchaseView.tsx";
import { RemoteBlock } from "../account/views/RemoteBlock.tsx";
import { SettingsView } from "../account/views/SettingsView.tsx";
import { ShopFrameView } from "../account/views/ShopFrameView.tsx";
import { ShopView } from "../account/views/ShopView.tsx";

/** A dialog covers the page, so it is opened on demand. */
function OnDemand({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <HStack>
      <Button label={label} onClick={() => setOpen(true)} />
      {isOpen ? children(() => setOpen(false)) : null}
    </HStack>
  );
}

function draw<P>(states: Record<string, P>, view: (props: P, name: string) => ReactNode) {
  return Object.entries(states).map(([name, props]) => ({ name, node: view(props, name) }));
}

export function DesignPage(): JSX.Element {
  const { locale } = useLocale();
  const [params] = useSearchParams();
  const fixtures = accountFixtures(locale);

  const screens = {
    frame: draw(fixtures.frame, (props) => <AccountFrameView {...props} />),
    overview: draw(fixtures.overview, (props) => <OverviewView {...props} />),
    lessons: draw(fixtures.lessons, (data) => (
      <LessonsFrame>
        <RemoteBlock data={data}>{(props) => <LessonsView {...props} />}</RemoteBlock>
      </LessonsFrame>
    )),
    progress: draw(fixtures.progress, (props) => <ProgressView {...props} />),
    balance: draw(fixtures.balance, (props) => <BalanceView {...props} />),
    history: draw(fixtures.history, (props) => <HistoryView {...props} />),
    payments: draw(fixtures.payments, ({ balance, shop, history }) => (
      <PaymentsView
        balance={balance}
        history={history}
        shop={
          <ShopFrameView dialog={null} closeDialog={() => {}}>
            <ShopView {...shop} />
          </ShopFrameView>
        }
      />
    )),
    shop: draw(fixtures.shop, (props) => <ShopView {...props} />),
    myPayments: draw(fixtures.myPayments, (props) => <MyPaymentsView {...props} />),
    purchase: draw(fixtures.purchase, (props) => <PurchaseView {...props} />),
    paymentStatus: draw(fixtures.paymentStatus, (props) => <PaymentStatusView {...props} />),
    settings: draw(fixtures.settings, (props) => <SettingsView {...props} />),
    avatarPicker: draw(fixtures.avatarPicker, (props, name) => (
      <OnDemand label={`open ${name}`}>{(close) => <AvatarPickerView {...props} close={close} />}</OnDemand>
    )),
    shopDialog: draw(fixtures.purchase, (props, name) => (
      <OnDemand label={`open ${name}`}>
        {(close) => (
          <ShopFrameView closeDialog={close} dialog={<PurchaseView {...props} close={close} />}>
            {null}
          </ShopFrameView>
        )}
      </OnDemand>
    )),
  };

  const asked = params.get("screen");
  const shown = Object.entries(screens).filter(([screen]) => !asked || screen === asked);

  return (
    <LayoutContent padding={4}>
      <VStack gap={8} width="100%" maxWidth="69rem">
        <Text type="supporting" color="secondary">
          {FIXTURES_MARK}
        </Text>
        {shown.map(([screen, states]) => (
          <VStack key={screen} gap={5}>
            <Heading level={2}>{screen}</Heading>
            {states.map(({ name, node }) => (
              <VStack key={name} gap={2}>
                <Heading level={3}>{`${screen}: ${name}`}</Heading>
                {node}
              </VStack>
            ))}
          </VStack>
        ))}
      </VStack>
    </LayoutContent>
  );
}
