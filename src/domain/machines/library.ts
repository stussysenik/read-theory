import type { Machine } from '../machine.ts';

/**
 * Implicit machine found in the first draft of the app: a pile of flags
 * (`loading`, `error`, `books.length === 0`) that could all be true at once and
 * produced the classic "empty state flashes before the list" bug.
 */
export type LibraryState =
  | { status: 'booting' }
  | { status: 'ready'; bookCount: number }
  | { status: 'empty' }
  | { status: 'failed'; message: string };

export type LibraryEvent =
  | { type: 'LOADED'; bookCount: number }
  | { type: 'FAILED'; message: string }
  | { type: 'RETRY' };

export const libraryMachine: Machine<LibraryState, LibraryEvent> = {
  id: 'library',
  title: 'Library bootstrap — opening the app and loading the shelf',
  initial: { status: 'booting' },
  accepts: {
    booting: ['LOADED', 'FAILED'],
    ready: ['LOADED', 'FAILED', 'RETRY'],
    empty: ['LOADED', 'FAILED', 'RETRY'],
    failed: ['LOADED', 'RETRY'],
  },
  reduce: (state, event) => {
    switch (event.type) {
      case 'LOADED':
        return event.bookCount === 0 ? { status: 'empty' } : { status: 'ready', bookCount: event.bookCount };
      case 'FAILED':
        return { status: 'failed', message: event.message };
      case 'RETRY':
        return { status: 'booting' };
      default:
        return state;
    }
  },
};
