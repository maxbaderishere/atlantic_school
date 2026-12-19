// A list that comes from the server page by page ("show more").
import { useCallback, useState } from "react";

import { useRemote } from "../teacher/use-remote.ts";
import type { Remote } from "../teacher/use-remote.ts";

interface Pages<T> {
  items: T[];
  hasMore: boolean;
}

export interface PagesHandle<T> {
  state: Remote<Pages<T>>;
  reload: () => void;
  isLoadingMore: boolean;
  /** Why the last "show more" failed; null when it did not. */
  moreError: unknown;
  loadMore: () => Promise<void>;
  /** Takes an item off the screen, when it left this list on the server. */
  remove: (id: number) => void;
}

/**
 * @param loadPage Gets the items from this offset; keep it stable (useCallback), a new one loads again.
 * @param pageSize How many items a full page has: a shorter one is the last.
 */
export function usePages<T extends { id: number }>(
  loadPage: (offset: number) => Promise<T[]>,
  pageSize: number,
): PagesHandle<T> {
  const load = useCallback(async (): Promise<Pages<T>> => {
    const items = await loadPage(0);
    return { items, hasMore: items.length === pageSize };
  }, [loadPage, pageSize]);
  const { state, reload, update } = useRemote(load);
  const [isLoadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);

  const loadMore = async (): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await loadPage(state.data.items.length);
      update(({ items }) => {
        // The list may have moved on the server meanwhile: an item must not come twice
        const shown = new Set(items.map((item) => item.id));
        return {
          items: [...items, ...page.filter((item) => !shown.has(item.id))],
          hasMore: page.length === pageSize,
        };
      });
    } catch (err) {
      setMoreError(err);
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = useCallback(
    (id: number) =>
      update(({ items, hasMore }) => ({ items: items.filter((item) => item.id !== id), hasMore })),
    [update],
  );

  return { state, reload, isLoadingMore, moreError, loadMore, remove };
}
