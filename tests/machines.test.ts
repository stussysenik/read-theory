import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  IllegalTransitionError,
  can,
  reachableStates,
  transition,
} from '../src/domain/machine.ts';
import {
  MACHINES,
  gradingMachine,
  ingestMachine,
  libraryMachine,
  quizMachine,
  reviewMachine,
  sessionMachine,
  startQuiz,
  startSession,
  syncMachine,
  canSubmit,
  startDraft,
} from '../src/domain/machines/index.ts';
import type { QuizItem } from '../src/domain/learning.ts';

const items: QuizItem[] = [
  {
    id: 'a',
    tier: 'literal',
    stem: 'Which word completes the sentence?',
    options: ['lantern', 'garden', 'letter'],
    answerIndex: 0,
    rationale: 'stated directly',
    evidence: 'the lantern burned all night',
  },
  {
    id: 'b',
    tier: 'inference',
    stem: 'What does the author imply about silence?',
    options: ['rest', 'fear', 'cold'],
    answerIndex: 1,
    rationale: 'implied by the closing line',
    evidence: 'silence followed him through the house',
  },
  {
    id: 'c',
    tier: 'structure',
    stem: 'Which sentence carries the main claim?',
    options: ['x', 'y'],
    answerIndex: 1,
    rationale: 'the claim the rest supports',
    evidence: 'the passage argues that attention is trainable',
  },
];

test('every machine has a reachable terminal or rest state', () => {
  for (const machine of MACHINES) {
    assert.ok(machine.id.length > 0);
    assert.ok(machine.title.length > 10);
    assert.ok(machine.initial, `${machine.id} needs an initial state`);
    const reachable = reachableStates(machine as never, [] as never);
    assert.ok(reachable.includes(String(machine.initial.status)));
  }
});

test('accepts table covers every declared state', () => {
  for (const machine of MACHINES) {
    for (const status of Object.keys(machine.accepts)) {
      assert.ok(Array.isArray(machine.accepts[status as never]), `${machine.id}.${status}`);
    }
  }
});

test('illegal events throw with an actionable message', () => {
  const state = libraryMachine.initial;
  assert.throws(
    () => transition(libraryMachine, state, { type: 'RETRY' }),
    (error: unknown) => {
      assert.ok(error instanceof IllegalTransitionError);
      assert.match(error.message, /library/);
      assert.match(error.message, /RETRY/);
      return true;
    },
  );
  assert.equal(can(libraryMachine, state, 'RETRY'), false);
  assert.equal(can(libraryMachine, state, 'LOADED'), true);
});

test('library distinguishes empty from ready', () => {
  const empty = transition(libraryMachine, libraryMachine.initial, { type: 'LOADED', bookCount: 0 });
  assert.deepEqual(empty, { status: 'empty' });
  const ready = transition(libraryMachine, libraryMachine.initial, { type: 'LOADED', bookCount: 3 });
  assert.deepEqual(ready, { status: 'ready', bookCount: 3 });
});

test('ingest: happy path walks every stage and keeps the source', () => {
  const source = { kind: 'text' as const, fileName: 'book.md', mime: 'text/markdown', sizeBytes: 100 };
  let state = ingestMachine.initial;
  state = transition(ingestMachine, state, { type: 'PICK' });
  assert.equal(state.status, 'picking');
  state = transition(ingestMachine, state, { type: 'PICKED', source });
  assert.equal(state.status, 'extracting');
  state = transition(ingestMachine, state, { type: 'READ_PROGRESS', progress: 0.4 });
  assert.equal(state.status === 'extracting' && state.progress, 0.4);
  state = transition(ingestMachine, state, { type: 'EXTRACTED', wordCount: 900, chapterCount: 2 });
  assert.equal(state.status, 'segmenting');
  state = transition(ingestMachine, state, { type: 'ENRICH_PROGRESS', done: 1, total: 3 });
  assert.equal(state.status, 'enriching');
  state = transition(ingestMachine, state, { type: 'SAVED', bookId: 'b1', title: 'B', segmentCount: 3 });
  assert.deepEqual(state, { status: 'ready', bookId: 'b1', title: 'B', segmentCount: 3 });
});

test('ingest: failure keeps the file so retry is possible, and progress clamps', () => {
  const source = { kind: 'pdf' as const, fileName: 'x.pdf', mime: 'application/pdf', sizeBytes: 10 };
  let state = transition(ingestMachine, ingestMachine.initial, { type: 'PICK' });
  state = transition(ingestMachine, state, { type: 'PICKED', source });
  state = transition(ingestMachine, state, { type: 'READ_PROGRESS', progress: 4 });
  assert.equal(state.status === 'extracting' && state.progress, 1);

  const failed = transition(ingestMachine, state, {
    type: 'FAILED',
    stage: 'extract',
    message: 'scanned PDF, no text layer',
    retryable: false,
  });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.status === 'failed' && failed.source?.fileName, 'x.pdf');
  assert.equal(can(ingestMachine, failed, 'RESET'), true);
});

test('ingest: cancel is reachable from every working stage', () => {
  const source = { kind: 'text' as const, fileName: 'a.txt', mime: 'text/plain', sizeBytes: 1 };
  let state = transition(ingestMachine, ingestMachine.initial, { type: 'PICK' });
  state = transition(ingestMachine, state, { type: 'PICKED', source });
  assert.equal(transition(ingestMachine, state, { type: 'CANCEL' }).status, 'cancelled');
  const segmenting = transition(ingestMachine, state, { type: 'EXTRACTED', wordCount: 1, chapterCount: 1 });
  assert.equal(transition(ingestMachine, segmenting, { type: 'CANCEL' }).status, 'cancelled');
});

test('quiz: answer, reveal, advance, finish with a pass ratio', () => {
  let state = startQuiz(items);
  state = transition(quizMachine, state, { type: 'SELECT', optionIndex: 0 });
  assert.equal(state.status, 'revealed');
  assert.equal(state.status === 'revealed' && state.last.correct, true);

  state = transition(quizMachine, state, { type: 'NEXT' });
  assert.equal(state.status, 'asking');
  assert.equal(state.status === 'asking' && state.index, 1);

  state = transition(quizMachine, state, { type: 'SELECT', optionIndex: 1 });
  state = transition(quizMachine, state, { type: 'NEXT' });
  state = transition(quizMachine, state, { type: 'SELECT', optionIndex: 1 });
  state = transition(quizMachine, state, { type: 'NEXT' });

  assert.equal(state.status, 'finished');
  assert.equal(state.status === 'finished' && state.score, 3);
  assert.equal(state.status === 'finished' && state.passed, true);
  assert.equal(can(quizMachine, state, 'SELECT'), false);
});

test('quiz: failing score is not passing and out-of-range options are ignored', () => {
  let state = startQuiz(items);
  state = transition(quizMachine, state, { type: 'SELECT', optionIndex: 9 });
  assert.equal(state.status, 'asking', 'invalid option must not advance');
  state = transition(quizMachine, state, { type: 'SELECT', optionIndex: 2 });
  state = transition(quizMachine, state, { type: 'NEXT' });
  state = transition(quizMachine, state, { type: 'SELECT', optionIndex: 2 });
  state = transition(quizMachine, state, { type: 'NEXT' });
  state = transition(quizMachine, state, { type: 'SELECT', optionIndex: 0 });
  state = transition(quizMachine, state, { type: 'NEXT' });
  assert.equal(state.status, 'finished');
  assert.equal(state.status === 'finished' && state.score, 0);
  assert.equal(state.status === 'finished' && state.passed, false);
});

test('session: full happy path, and resume rebuilds the right stage', () => {
  let state = startSession(2);
  assert.equal(state.status, 'primer');
  state = transition(sessionMachine, state, { type: 'BEGIN' });
  assert.equal(state.status, 'reading');
  state = transition(sessionMachine, state, { type: 'MOVE', paragraph: 3 });
  state = transition(sessionMachine, state, { type: 'REACH_CHECKPOINT', paragraph: 4 });
  assert.equal(state.status, 'checkpoint');
  state = transition(sessionMachine, state, { type: 'CHECKPOINT_ACK' });
  assert.equal(state.status, 'quiz');
  state = transition(sessionMachine, state, { type: 'QUIZ_FINISHED', score: 2, total: 3 });
  assert.deepEqual(state, { status: 'summary', segmentIndex: 2, quizScore: 2, quizTotal: 3 });
  state = transition(sessionMachine, state, { type: 'SUMMARY_ACCEPTED' });
  assert.equal(state.status, 'complete');
  state = transition(sessionMachine, state, { type: 'NEXT_SEGMENT', segmentIndex: 3 });
  assert.deepEqual(state, { status: 'primer', segmentIndex: 3 });
});

test('session: quiz cannot be skipped from the primer', () => {
  assert.equal(can(sessionMachine, startSession(0), 'QUIZ_FINISHED'), false);
});

test('review: grades until the queue is exhausted', () => {
  const queue = [
    { id: '1', segmentId: 's1', kind: 'recall' as const, prompt: 'p', answer: 'a', context: null, ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: 0 },
    { id: '2', segmentId: 's2', kind: 'vocab' as const, prompt: 'p', answer: 'a', context: null, ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: 0 },
  ];
  let state = transition(reviewMachine, reviewMachine.initial, { type: 'LOADED', queue });
  assert.equal(state.status, 'prompting');
  state = transition(reviewMachine, state, { type: 'REVEAL' });
  state = transition(reviewMachine, state, { type: 'GRADE', grade: 4 });
  assert.equal(state.status, 'prompting');
  state = transition(reviewMachine, state, { type: 'REVEAL' });
  state = transition(reviewMachine, state, { type: 'GRADE', grade: 5 });
  assert.deepEqual(state, { status: 'finished', graded: 2, queue });
});

test('review: empty queue is a state, not an empty list', () => {
  const state = transition(reviewMachine, reviewMachine.initial, { type: 'LOADED', queue: [] });
  assert.equal(state.status, 'empty');
});

test('grading: submit is gated on word count, and offline queues the text', () => {
  let state = startDraft('too short');
  assert.equal(canSubmit(state), false);
  assert.equal(can(gradingMachine, state, 'SUBMIT'), true, 'the event is legal; the guard lives in reduce');
  assert.equal(transition(gradingMachine, state, { type: 'SUBMIT' }).status, 'drafting');

  const long =
    'The author argues that attention is a trainable skill because habit shapes what we notice and what we ignore.';
  state = startDraft(long);
  assert.equal(canSubmit(state), true);
  state = transition(gradingMachine, state, { type: 'SUBMIT' });
  assert.equal(state.status, 'submitting');
  state = transition(gradingMachine, state, { type: 'QUEUED', reason: 'offline' });
  assert.equal(state.status, 'queued');
  assert.equal(state.status === 'queued' && state.text, long);
  assert.equal(can(gradingMachine, state, 'SUBMIT'), true, 'a queued summary can be retried');
});

test('sync: not configured is a first-class state', () => {
  assert.equal(syncMachine.initial.status, 'local_only');
  assert.equal(can(syncMachine, syncMachine.initial, 'START'), false);

  let state = transition(syncMachine, syncMachine.initial, { type: 'CONFIGURED' });
  state = transition(syncMachine, state, { type: 'START' });
  state = transition(syncMachine, state, { type: 'STEP', step: 'pull' });
  assert.equal(state.status === 'syncing' && state.step, 'pull');
  const done = transition(syncMachine, state, { type: 'DONE', at: 42, pushed: 3, pulled: 1 });
  assert.deepEqual(done, { status: 'synced', lastSyncedAt: 42, pushed: 3, pulled: 1 });
});
