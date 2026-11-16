import { createMemoryStore } from './memoryStore.ts';
import type { Store } from './store.ts';

/**
 * Typed fallback for `./createStore` imports.
 *
 * Metro resolves `createStore.web.ts` on web and `createStore.native.ts` on
 * device, which is where the real driver choice happens. This file exists so
 * `tsc` (and any Node tooling) has a concrete module to resolve; it is the
 * web implementation, so even if it were ever picked the app still works.
 */
export function createStore(): Store {
  return createMemoryStore();
}
