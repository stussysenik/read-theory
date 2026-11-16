import type { Machine } from '../machine.ts';

export type GradeResult = {
  /** 0..1 */
  score: number;
  passed: boolean;
  feedback: string[];
  /** Verbatim sentences from the segment that justify the score. */
  evidence: string[];
  gradedBy: 'rubric' | 'remote';
};

/**
 * Implicit machine: the "Feynman summary" box had submit → spinner → result
 * crammed into one component, and losing connectivity lost the learner's whole
 * written summary. `queued` exists so writing is never destroyed: it is saved
 * locally and can be graded later.
 */
export type GradingState =
  | { status: 'drafting'; text: string; wordCount: number }
  | { status: 'submitting'; text: string; wordCount: number }
  | { status: 'graded'; text: string; result: GradeResult }
  | { status: 'queued'; text: string; wordCount: number; reason: 'offline' | 'unavailable' }
  | { status: 'failed'; text: string; wordCount: number; message: string };

export type GradingEvent =
  | { type: 'EDIT'; text: string }
  | { type: 'SUBMIT' }
  | { type: 'GRADED'; result: GradeResult }
  | { type: 'QUEUED'; reason: 'offline' | 'unavailable' }
  | { type: 'FAILED'; message: string }
  | { type: 'RESET' };

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}

export function startDraft(text = ''): GradingState {
  return { status: 'drafting', text, wordCount: countWords(text) };
}

/** The summary is gated at 12 words: enough to require a real claim, short enough to finish. */
export const MIN_SUMMARY_WORDS = 12;
export const MAX_SUMMARY_WORDS = 120;

export function canSubmit(state: GradingState): boolean {
  if (state.status !== 'drafting') return false;
  return state.wordCount >= MIN_SUMMARY_WORDS && state.wordCount <= MAX_SUMMARY_WORDS;
}

export const gradingMachine: Machine<GradingState, GradingEvent> = {
  id: 'grading',
  title: 'Written summary grading — draft, submit, grade or queue offline',
  initial: startDraft(),
  accepts: {
    drafting: ['EDIT', 'SUBMIT', 'RESET'],
    submitting: ['GRADED', 'QUEUED', 'FAILED'],
    graded: ['EDIT', 'RESET'],
    queued: ['EDIT', 'SUBMIT', 'RESET'],
    failed: ['EDIT', 'SUBMIT', 'RESET'],
  },
  reduce: (state, event) => {
    switch (event.type) {
      case 'EDIT':
        return startDraft(event.text);
      case 'SUBMIT':
        if (state.status !== 'drafting' && state.status !== 'queued' && state.status !== 'failed') return state;
        if (state.status === 'drafting' && !canSubmit(state)) return state;
        return { status: 'submitting', text: state.text, wordCount: countWords(state.text) };
      case 'GRADED':
        if (state.status !== 'submitting') return state;
        return { status: 'graded', text: state.text, result: event.result };
      case 'QUEUED':
        if (state.status !== 'submitting') return state;
        return { status: 'queued', text: state.text, wordCount: state.wordCount, reason: event.reason };
      case 'FAILED':
        if (state.status !== 'submitting') return state;
        return {
          status: 'failed',
          text: state.text,
          wordCount: state.wordCount,
          message: event.message,
        };
      case 'RESET':
        return startDraft(imageOf(state));
      default:
        return state;
    }
  },
};

function imageOf(state: GradingState): string {
  return 'text' in state ? state.text : '';
}
