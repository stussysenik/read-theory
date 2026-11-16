import { createNativeStore } from './nativeStore.ts';
import type { Store } from './store.ts';

export function createStore(): Store {
  return createNativeStore();
}
