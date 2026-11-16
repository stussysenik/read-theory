import type { Machine } from '../machine.ts';
import type { QuizItem, QuizTier } from '../learning.ts';

/**
 * Implicit machine found in the design: `currentQuestion`, `selected`,
 * `showAnswer`, `score` as independent useState calls. Leaving the app mid-quiz
 * and coming back produced a revealed answer with no question, or a negative
 * index. The machine makes "answer shown" a state, not a boolean beside the
 * index.
 *
 * UX: exactly one decision per screen (asking → revealed), so the learner can
 * never be looking at two live choices at once (Laws of UX: choice overload).
 */
export type Answer = {
  itemId: string;
  tier: QuizTier;
  optionIndex: number;
  correct: boolean;
};

export type QuizState =
  | { status: 'asking'; items: QuizItem[]; index: number; answers: Answer[] }
  | { status: 'revealed'; items: QuizItem[]; index: number; answers: Answer[]; last: Answer }
  | {
      status: 'finished';
      items: QuizItem[];
      answers: Answer[];
      score: number;
      passed: boolean;
    };

export type QuizEvent =
  | { type: 'SELECT'; optionIndex: number }
  | { type: 'NEXT' }
  | { type: 'RESTART' };

export function startQuiz(items: QuizItem[]): QuizState {
  return { status: 'asking', items, index: 0, answers: [] };
}

export const quizMachine: Machine<QuizState, QuizEvent> = {
  id: 'quiz',
  title: 'Comprehension quiz — one item at a time, answer then reveal',
  initial: startQuiz([]),
  accepts: {
    asking: ['SELECT', 'RESTART'],
    revealed: ['NEXT', 'RESTART'],
    finished: ['RESTART'],
  },
  reduce: (state, event) => {
    switch (event.type) {
      case 'RESTART':
        return startQuiz(imageOf(state));
      case 'SELECT': {
        if (state.status !== 'asking') return state;
        const item = state.items[state.index];
        if (!item) return state;
        const valid = event.optionIndex >= 0 && event.optionIndex < item.options.length;
        if (!valid) return state;
        const answer: Answer = {
          itemId: item.id,
          tier: item.tier,
          optionIndex: event.optionIndex,
          correct: event.optionIndex === item.answerIndex,
        };
        return {
          status: 'revealed',
          items: state.items,
          index: state.index,
          answers: [...state.answers, answer],
          last: answer,
        };
      }
      case 'NEXT': {
        if (state.status !== 'revealed') return state;
        const nextIndex = state.index + 1;
        if (nextIndex >= state.items.length) {
          const score = state.answers.filter((a) => a.correct).length;
          return {
            status: 'finished',
            items: state.items,
            answers: state.answers,
            score,
            passed: isPassing(score, state.items.length),
          };
        }
        return { status: 'asking', items: state.items, index: nextIndex, answers: state.answers };
      }
      default:
        return state;
    }
  },
};

/** 2/3 correct is the pass line used across the app (session, SRS, review). */
export const PASS_RATIO = 2 / 3;

export function isPassing(score: number, total: number): boolean {
  if (total <= 0) return false;
  return score / total >= PASS_RATIO;
}

function imageOf(state: QuizState): QuizItem[] {
  return state.items;
}

export function quizProgress(state: QuizState): { current: number; total: number } {
  const total = state.items.length;
  if (state.status === 'finished') return { current: total, total };
  return { current: state.index + 1, total };
}
