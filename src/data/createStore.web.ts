import { createMemoryStore } from './memoryStore.ts';
import type { Store } from './store.ts';

export function createStore(): Store {
  return createMemoryStore();
}
