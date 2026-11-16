import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { createStore } from '../data/createStore';
import type { Store } from '../data/store';

type StoreContextValue = { store: Store; userId: string; ready: boolean; error: string | null };

const StoreContext = createContext<StoreContextValue | null>(null);

/**
 * One store instance per app run. `init()` is idempotent and runs once, so the
 * first frame can render a skeleton while the seed library lands.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState<Store>(() => createStore());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    store
      .init()
      .then(() => {
        if (mounted) setReady(true);
      })
      .catch((cause: unknown) => {
        if (mounted) setError(cause instanceof Error ? cause.message : 'Could not open the library');
      });
    return () => {
      mounted = false;
    };
  }, [store]);

  const value = useMemo<StoreContextValue>(
    () => ({ store, userId: 'demo-user', ready, error }),
    [store, ready, error],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside <StoreProvider>');
  return context;
}
