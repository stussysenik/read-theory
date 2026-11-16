import type { Machine } from '../machine.ts';
import type { Grade } from '../srs.ts';

/**
 * Implicit machine: the review screen used `cards`, `index`, `showBack` and
 * `finished`, so grading the last card could both show "all done" and an empty
 * back face. Here `finished` is terminal and holds the real summary.
 */
export type ReviewCard = {
  id: string;
  segmentId: string;
  kind: 'recall' | 'vocab';
  prompt: string;
  answer: string;
  context: string | null;
  /** SM-2 state, carried through so grading can schedule without a second read. */
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: number;
};

export type ReviewState =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'prompting'; queue: ReviewCard[]; index: number; graded: number }
  | { status: 'revealed'; queue: ReviewCard[]; index: number; graded: number }
  | { status: 'finished'; graded: number; queue: ReviewCard[] };

export type ReviewEvent =
  | { type: 'LOADED'; queue: ReviewCard[] }
  | { type: 'REVEAL' }
  | { type: 'GRADE'; grade: Grade }
  | { type: 'RELOAD' };

export const reviewMachine: Machine<ReviewState, ReviewEvent> = {
  id: 'review',
  title: 'Spaced repetition review — prompt, reveal, grade, next',
  initial: { status: 'loading' },
  accepts: {
    loading: ['LOADED'],
    empty: ['RELOAD'],
    prompting: ['REVEAL'],
    revealed: ['GRADE'],
    finished: ['RELOAD'],
  },
  reduce: (state, event) => {
    switch (event.type) {
      case 'RELOAD':
        return { status: 'loading' };
      case 'LOADED':
        return event.queue.length === 0
          ? { status: 'empty' }
          : { status: 'prompting', queue: event.queue, index: 0, graded: 0 };
      case 'REVEAL':
        return state.status === 'prompting'
          ? { status: 'revealed', queue: state.queue, index: state.index, graded: state.graded }
          : state;
      case 'GRADE': {
        if (state.status !== 'revealed') return state;
        const nextIndex = state.index + 1;
        const graded = state.graded + 1;
        if (nextIndex >= state.queue.length) {
          return { status: 'finished', graded, queue: state.queue };
        }
        return { status: 'prompting', queue: state.queue, index: nextIndex, graded };
      }
      default:
        return state;
    }
  },
};

export function currentCard(state: ReviewState): ReviewCard | null {
  if (state.status === 'prompting' || state.status === 'revealed') {
    return state.queue[state.index] ?? null;
  }
  return null;
}
