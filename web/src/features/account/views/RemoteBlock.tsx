// The three states of a block of the account: loading, failed with "try again", and ready.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Spinner } from "@astryxdesign/core/Spinner";
import type { JSX, ReactNode } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { Loadable } from "./contract.ts";

export interface RemoteBlockProps<T> {
  data: Loadable<T>;
  /** What could not be loaded; the list by default. */
  failedText?: string;
  children: (data: T) => ReactNode;
}

export function RemoteBlock<T>({ data, failedText, children }: RemoteBlockProps<T>): JSX.Element {
  const text = useText();
  switch (data.status) {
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
          endContent={<Button label={text.tryAgain} onClick={data.retry} />}
        />
      );
    case "ready":
      return <>{children(data.data)}</>;
  }
}
