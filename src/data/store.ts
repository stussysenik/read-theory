import type { LearningPayload } from '../domain/learning.ts';
import type { SessionStage } from '../domain/machines/session.ts';
import type { Card, Book, BookSummary, LibraryStats, Progress, Segment } from './types.ts';

/**
 * The persistence seam.
 *
 * Two implementations ship today (`nativeStore.ts` over Drizzle + expo-sqlite,
 * `memoryStore.ts` for web), and a Turso-backed one plugs in here without
 * touching a screen. Every method is async even where the web store is
 * synchronous, because the cloud store will not be.
 */
export type Store = {
  readonly kind: 'sqlite' | 'memory';

  /** Idempotent: create tables, seed the demo library, ensure the demo user. */
  init(): Promise<void>;
  currentUser(): Promise<{ id: string; name: string; email: string }>;

  listBooks(userId: string): Promise<BookSummary[]>;
  getBook(bookId: string): Promise<Book | null>;
  listSegments(bookId: string): Promise<Segment[]>;
  getSegment(segmentId: string): Promise<Segment | null>;

  saveBook(input: { book: Book; segments: Segment[] }): Promise<void>;
  savePayload(segmentId: string, payload: LearningPayload): Promise<void>;

  getProgress(userId: string, segmentId: string): Promise<Progress | null>;
  listProgress(userId: string, bookId: string): Promise<Progress[]>;
  saveProgress(progress: Progress): Promise<void>;

  dueCards(userId: string, now: number, limit?: number): Promise<Card[]>;
  saveCard(card: Card): Promise<void>;
  upsertCards(cards: Card[]): Promise<void>;

  recordAttempt(input: {
    userId: string;
    segmentId: string;
    kind: 'quiz' | 'summary' | 'cloze';
    score: number;
    total: number;
    detail?: string | null;
    at: number;
  }): Promise<void>;

  stats(userId: string, now: number): Promise<LibraryStats>;
};

/** Stage order used to decide where a learner left off. */
const STAGE_RANK: Record<SessionStage, number> = {
  primer: 0,
  reading: 1,
  checkpoint: 2,
  quiz: 3,
  summary: 4,
  complete: 5,
};

/**
 * One implementation of "where am I?" shared by both stores so the library card
 * and the reader can never disagree.
 */
export function summarizeBooks(
  books: Book[],
  segments: Segment[],
  progress: Progress[],
): BookSummary[] {
  return books
    .map((book) => {
      const own = segments.filter((segment) => segment.bookId === book.id).sort(byIndex);
      const ownProgress = progress.filter((entry) => entry.bookId === book.id);
      const completedSegments = ownProgress.filter((entry) => entry.completed).length;
      const nextSegmentIndex = pickNextIndex(own, ownProgress);
      const lastOpenedAt =
        ownProgress.reduce<number | null>(
          (latest, entry) => (latest === null || entry.lastOpenedAt > latest ? entry.lastOpenedAt : latest),
          null,
        ) ?? null;
      return { book, completedSegments, nextSegmentIndex, lastOpenedAt };
    })
    .sort((a, b) => (b.lastOpenedAt ?? b.book.updatedAt) - (a.lastOpenedAt ?? a.book.updatedAt));
}

export function pickNextIndex(segments: Segment[], progress: Progress[]): number {
  const bySegment = new Map(progress.map((entry) => [entry.segmentId, entry]));
  for (const segment of segments) {
    const entry = bySegment.get(segment.id);
    if (!entry) return segment.sequenceIndex;
    if (!entry.completed) return segment.sequenceIndex;
  }
  return segments.length === 0 ? 0 : segments[segments.length - 1].sequenceIndex;
}

export function byIndex(a: Segment, b: Segment): number {
  return a.sequenceIndex - b.sequenceIndex;
}

export function rankStage(stage: SessionStage): number {
  return STAGE_RANK[stage];
}

/** Recent activity streak, in local days, from completion timestamps. */
export function streakFrom(progress: Progress[], now: number): number {
  const days = new Set(
    progress.filter((entry) => entry.completed).map((entry) => dayKey(entry.lastOpenedAt)),
  );
  let streak = 0;
  let cursor = now;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor -= 24 * 60 * 60 * 1000;
  }
  return streak;
}

function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
