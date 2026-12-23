// The student's lesson balance: asks the server and shows it. Nothing at all while lessons are not
// counted, so there is no loading state either: it would only flash.
import { useEffect } from "react";
import type { JSX } from "react";

import type { Balance } from "../../core/account.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { balanceLines } from "./balance-text.ts";
import { BalanceView } from "./views/BalanceView.tsx";

/**
 * @param load Gets the balance; keep it stable.
 * @param version Grows when the balance has changed on the server: it is asked for again.
 */
export function BalanceSection({
  load,
  version = 0,
}: {
  load: () => Promise<Balance>;
  version?: number;
}): JSX.Element | null {
  const { locale, text } = useLocale();
  // `refresh` keeps the message and its button on the screen until the answer
  const { state, refresh } = useRemote(load);
  useEffect(() => {
    if (version > 0) {
      void refresh();
    }
  }, [version, refresh]);
  if (state.status === "failed") {
    return <BalanceView status="failed" retry={refresh} />;
  }
  if (state.status === "loading" || !state.data.tracked) {
    return null;
  }
  return <BalanceView status="ready" lines={balanceLines(state.data, locale, text)} />;
}
