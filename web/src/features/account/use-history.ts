// The history of the balance: the newest page with the balance it ends at, then older pages.
import { useCallback, useEffect, useRef, useState } from "react";

import type { createAccountApi } from "../../core/account.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { historyRows } from "./history-rows.ts";
import type { HistoryViewProps } from "./views/contract.ts";

const PAGE = 50;

/**
 * @param api Keep it stable.
 * @param version Grows when the balance has changed on the server: it is all read again.
 */
export function useHistory(api: ReturnType<typeof createAccountApi>, version: number): HistoryViewProps {
  const { locale, text } = useLocale();
  const load = useCallback(async () => {
    const [balance, entries] = await Promise.all([api.balance(), api.history(undefined, PAGE)]);
    return { balance, entries, hasMore: entries.length === PAGE };
  }, [api]);
  const { state, refresh, update } = useRemote(load);
  useEffect(() => {
    if (version > 0) {
      void refresh();
    }
  }, [version, refresh]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const asking = useRef(false);

  if (state.status === "loading") {
    return { status: "loading" };
  }
  if (state.status === "failed") {
    return { status: "failed", retry: () => void refresh() };
  }
  const { balance, entries, hasMore } = state.data;

  const more = async (): Promise<void> => {
    if (asking.current) {
      return;
    }
    asking.current = true;
    setBusy(true);
    setFailed(false);
    const before = entries.at(-1)!.id;
    try {
      const older = await api.history(before, PAGE);
      // Not after a history that was read again meanwhile: the rows would leave a gap or repeat
      update((data) =>
        data.entries.at(-1)?.id === before
          ? { ...data, entries: [...data.entries, ...older], hasMore: older.length === PAGE }
          : data,
      );
    } catch {
      setFailed(true);
    }
    asking.current = false;
    setBusy(false);
  };

  return {
    status: "ready",
    data: {
      rows: historyRows(balance, entries, locale, text),
      more: hasMore ? () => void more() : null,
      isBusy: busy,
      moreFailed: failed,
    },
  };
}
