/**
 * SM-2 spaced repetition, kept intentionally small and pure.
 *
 * Grades: 0 = again, 3 = hard, 4 = good, 5 = easy (the four buttons the UI
 * shows). Anything below 3 resets the interval and counts a lapse, which is the
 * signal that the learner did not actually comprehend the segment.
 */
export type Grade = 0 | 1 | 2 | 3 | 4 | 5;

export type SrsState = {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: number;
};

export const MIN_EASE = 1.3;
export const DAY_MS = 24 * 60 * 60 * 1000;

export function newCard(now: number): SrsState {
  return { ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: now };
}

export function schedule(state: SrsState, grade: Grade, now: number): SrsState {
  const ease = clampEase(
    state.ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)),
  );

  if (grade < 3) {
    return {
      ease,
      intervalDays: 1,
      reps: 0,
      lapses: state.lapses + 1,
      dueAt: now + DAY_MS,
    };
  }

  const reps = state.reps + 1;
  const intervalDays =
    reps === 1 ? 1 : reps === 2 ? 6 : Math.max(1, Math.round(state.intervalDays * ease));

  return { ease, intervalDays, reps, lapses: state.lapses, dueAt: now + intervalDays * DAY_MS };
}

export function clampEase(ease: number): number {
  if (!Number.isFinite(ease)) return 2.5;
  return Math.min(3.2, Math.max(MIN_EASE, Math.round(ease * 1000) / 1000));
}

export function isDue(state: Pick<SrsState, 'dueAt'>, now: number): boolean {
  return state.dueAt <= now;
}

/** Human label for the next review, e.g. "in 6 days". */
export function describeInterval(state: SrsState, now: number): string {
  const delta = Math.max(0, state.dueAt - now);
  const days = Math.round(delta / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export type GradeOption = { grade: Grade; label: string; hint: string };

/** Single source of truth for the four review buttons. */
export const GRADE_OPTIONS: readonly GradeOption[] = [
  { grade: 0, label: 'Again', hint: 'No recall' },
  { grade: 3, label: 'Hard', hint: 'Barely' },
  { grade: 4, label: 'Good', hint: 'Recalled' },
  { grade: 5, label: 'Easy', hint: 'Automatic' },
];
