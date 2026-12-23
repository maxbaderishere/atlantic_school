// The student's lesson balance, as the views show it. Null while there is nothing to show: lessons
// that are not counted get no block, and no loading state either, which would only flash.
import { useCallback, useEffect } from "react";

import type { Balance } from "../../core/account.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { balanceLines } from "./balance-text.ts";
import type { BalanceViewProps } from "./views/contract.ts";

/**
 * @param load Gets the balance, keep it stable; null for someone who has none (not a student).
 * @param version Grows when the balance has changed on the server: it is asked for again.
 */
export function useBalance(load: (() => Promise<Balance>) | null, version = 0): BalanceViewProps | null {
  const { locale, text } = useLocale();
  const ask = useCallback(() => (load ? load() : Promise.resolve(null)), [load]);
  // `refresh` keeps the message and its button on the screen until the answer
  const { state, refresh } = useRemote(ask);
  useEffect(() => {
    if (version > 0) {
      void refresh();
    }
  }, [version, refresh]);
  if (state.status === "failed") {
    return { status: "failed", retry: refresh };
  }
  if (state.status === "loading" || !state.data?.tracked) {
    return null;
  }
  return { status: "ready", lines: balanceLines(state.data, locale, text) };
}
