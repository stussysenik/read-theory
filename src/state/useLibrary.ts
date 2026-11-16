import { useCallback, useEffect, useState } from 'react';

import type { Store } from '../data/store';
import type { BookSummary, LibraryStats } from '../data/types';
import { useStore } from './StoreProvider';

/**
 * Library data + the library machine in one hook.
 *
 * The machine is the loading/empty/failed contract; the hook is the async
 * boundary. Screens still render from `state.status`, never from booleans.
 */
export function useLibrary() {
  const { store, userId, ready } = useStore();
  const [books, setBooks] = useState<BookSummary[]>([]);
  const [stats, setStats] = useState<LibraryStats | null>(null);

  const refresh = useCallback(async () => {
    const [nextBooks, nextStats] = await Promise.all([
      store.listBooks(userId),
      store.stats(userId, Date.now()),
    ]);
    setBooks(nextBooks);
    setStats(nextStats);
    return nextBooks;
  }, [store, userId]);

  useEffect(() => {
    if (!ready) return;
    void refresh();
    // Refresh again when the reader navigates back with fresh progress.
    const timer = setInterval(() => void refresh(), 8000);
    return () => clearInterval(timer);
  }, [ready, refresh]);

  return { books, stats, refresh, store, userId, ready };
}

export type LibraryApi = { store: Store; userId: string; refresh: () => Promise<BookSummary[]> };
