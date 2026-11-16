import type { Machine } from '../machine.ts';

/**
 * The largest implicit machine in the design: a reading session woven through
 * `useState` in three components plus a scroll listener. Nothing survived an app
 * switch, and "where was I?" was unanswerable.
 *
 * This machine is the session's *shape*, not its answers: the quiz machine owns
 * item state, the grading machine owns the written summary. The session only
 * needs to know which stage the learner is standing in, so it can be persisted
 * as a single string and resumed exactly.
 *
 * UX: every stage has one primary action (IxDF: visibility of system status,
 * clear affordances). AX: `stage` is a 6-value enum — cheap to store, diff, log
 * and assert on.
 */
export type SessionStage = 'primer' | 'reading' | 'checkpoint' | 'quiz' | 'summary' | 'complete';

export type SessionState =
  | { status: 'primer'; segmentIndex: number }
  | { status: 'reading'; segmentIndex: number; paragraph: number }
  | { status: 'checkpoint'; segmentIndex: number; paragraph: number }
  | { status: 'quiz'; segmentIndex: number }
  | { status: 'summary'; segmentIndex: number; quizScore: number; quizTotal: number }
  | { status: 'complete'; segmentIndex: number; quizScore: number; quizTotal: number };

export type SessionEvent =
  | { type: 'BEGIN' }
  | { type: 'START_READING' }
  | { type: 'MOVE'; paragraph: number }
  | { type: 'REACH_CHECKPOINT'; paragraph: number }
  | { type: 'CHECKPOINT_ACK' }
  | { type: 'QUIZ_FINISHED'; score: number; total: number }
  | { type: 'SUMMARY_ACCEPTED' }
  | { type: 'SUMMARY_SKIPPED' }
  | { type: 'NEXT_SEGMENT'; segmentIndex: number };

export function startSession(segmentIndex: number): SessionState {
  return { status: 'primer', segmentIndex };
}

/** Rehydrate a session from persisted progress without replaying events. */
export function resumeSession(stage: SessionStage, segmentIndex: number): SessionState {
  switch (stage) {
    case 'primer':
      return { status: 'primer', segmentIndex };
    case 'reading':
      return { status: 'reading', segmentIndex, paragraph: 0 };
    case 'checkpoint':
      return { status: 'checkpoint', segmentIndex, paragraph: 0 };
    case 'quiz':
      return { status: 'quiz', segmentIndex };
    case 'summary':
      return { status: 'summary', segmentIndex, quizScore: 0, quizTotal: 0 };
    case 'complete':
      return { status: 'complete', segmentIndex, quizScore: 0, quizTotal: 0 };
  }
}

export const sessionMachine: Machine<SessionState, SessionEvent> = {
  id: 'session',
  title: 'Reading session — primer, reading, checkpoint, quiz, summary',
  initial: startSession(0),
  accepts: {
    primer: ['BEGIN', 'START_READING'],
    reading: ['MOVE', 'REACH_CHECKPOINT', 'START_READING'],
    checkpoint: ['CHECKPOINT_ACK'],
    quiz: ['QUIZ_FINISHED'],
    summary: ['SUMMARY_ACCEPTED', 'SUMMARY_SKIPPED'],
    complete: ['NEXT_SEGMENT'],
  },
  reduce: (state, event) => {
    switch (event.type) {
      case 'BEGIN':
        return state.status === 'primer'
          ? { status: 'reading', segmentIndex: state.segmentIndex, paragraph: 0 }
          : state;
      case 'START_READING':
        if (state.status !== 'primer' && state.status !== 'reading') return state;
        return { status: 'reading', segmentIndex: state.segmentIndex, paragraph: 0 };
      case 'MOVE':
        return state.status === 'reading'
          ? { status: 'reading', segmentIndex: state.segmentIndex, paragraph: Math.max(0, event.paragraph) }
          : state;
      case 'REACH_CHECKPOINT':
        return state.status === 'reading'
          ? { status: 'checkpoint', segmentIndex: state.segmentIndex, paragraph: Math.max(0, event.paragraph) }
          : state;
      case 'CHECKPOINT_ACK':
        return state.status === 'checkpoint' ? { status: 'quiz', segmentIndex: state.segmentIndex } : state;
      case 'QUIZ_FINISHED':
        return state.status === 'quiz'
          ? {
              status: 'summary',
              segmentIndex: state.segmentIndex,
              quizScore: event.score,
              quizTotal: event.total,
            }
          : state;
      case 'SUMMARY_ACCEPTED':
        return state.status === 'summary'
          ? {
              status: 'complete',
              segmentIndex: state.segmentIndex,
              quizScore: state.quizScore,
              quizTotal: state.quizTotal,
            }
          : state;
      case 'SUMMARY_SKIPPED':
        return state.status === 'summary'
          ? {
              status: 'complete',
              segmentIndex: state.segmentIndex,
              quizScore: state.quizScore,
              quizTotal: state.quizTotal,
            }
          : state;
      case 'NEXT_SEGMENT':
        return startSession(event.segmentIndex);
      default:
        return state;
    }
  },
};

export function stageOf(state: SessionState): SessionStage {
  return state.status;
}

/** Progress through the session, used by the header bar. */
export const SESSION_ORDER: readonly SessionStage[] = [
  'primer',
  'reading',
  'checkpoint',
  'quiz',
  'summary',
  'complete',
];

export function sessionProgress(state: SessionState): number {
  const index = SESSION_ORDER.indexOf(stageOf(state));
  return (index + 1) / SESSION_ORDER.length;
}
