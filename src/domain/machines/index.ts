export * from './library.ts';
export * from './ingest.ts';
export * from './session.ts';
export * from './quiz.ts';
export * from './review.ts';
export * from './grading.ts';
export * from './sync.ts';

import { libraryMachine } from './library.ts';
import { ingestMachine } from './ingest.ts';
import { sessionMachine } from './session.ts';
import { quizMachine } from './quiz.ts';
import { reviewMachine } from './review.ts';
import { gradingMachine } from './grading.ts';
import { syncMachine } from './sync.ts';

/**
 * One list, consumed by the in-app inspector (`/machines`) and by
 * docs/state-machines.md. If you add a machine, add it here — the inspector and
 * the docs test both read this array, so they can never drift.
 */
export const MACHINES = [
  libraryMachine,
  ingestMachine,
  sessionMachine,
  quizMachine,
  reviewMachine,
  gradingMachine,
  syncMachine,
] as const;

export type MachineSummary = {
  id: string;
  title: string;
  states: { status: string; accepts: readonly string[] }[];
};

export function machineSummary(): MachineSummary[] {
  return MACHINES.map((machine) => ({
    id: machine.id,
    title: machine.title,
    states: Object.entries(machine.accepts).map(([status, accepts]) => ({
      status,
      accepts: accepts as readonly string[],
    })),
  }));
}
