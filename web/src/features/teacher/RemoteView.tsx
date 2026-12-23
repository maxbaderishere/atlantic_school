// The three states every screen of the panel has: loading, failed with "try again", and ready.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Spinner } from "@astryxdesign/core/Spinner";
import type { JSX, ReactNode } from "react";

import { useText } from "../../shared/i18n.tsx";
import type { Remote } from "./use-remote.ts";

export interface RemoteViewProps<T> {
  state: Remote<T>;
  reload: () => void;
  /** What could not be loaded; the list by default. */
  failedText?: string;
  children: (data: T) => ReactNode;
}

export function RemoteView<T>({ state, reload, failedText, children }: RemoteViewProps<T>): JSX.Element {
  const text = useText();
  switch (state.status) {
    case "loading":
      return (
        <Center padding={6}>
          <Spinner label={text.panelLoading} />
        </Center>
      );
    case "failed":
      return (
        <Banner
          role="alert"
          status="error"
          title={failedText ?? text.panelLoadFailed}
          endContent={<Button label={text.tryAgain} onClick={reload} />}
        />
      );
    case "ready":
      return <>{children(state.data)}</>;
  }
}
