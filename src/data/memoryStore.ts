import { buildHeuristicPayload, validatePayload, type LearningPayload } from '../domain/learning.ts';
import type { SessionStage } from '../domain/machines/session.ts';
import { buildSeedData } from './seedFactory.ts';
import type { Store } from './store.ts';
import { summarizeBooks } from './store.ts';
import type { Attempt, Book, BookSummary, Card, LibraryStats, Progress, Segment, User } from './types.ts';

/**
 * Web store.
 *
 * Expo SQLite on web needs a WASM asset plus cross-origin isolation headers,
 * which is a poor trade for a demo that must open from a plain link. Screens
 * only know the `Store` interface, so the SPA swaps in this tiny durable
 * key-value store instead of asking the platform for SQL.
 *
 * Same records, same interface, same seed — no screen code differs.
 */
type Snapshot = {
  version: 1;
  user: User | null;
  books: Book[];
  segments: Segment[];
  progress: Progress[];
  cards: Card[];
  attempts: Attempt[];
};

const STORAGE_KEY = 'readtheory.store.v1';

function emptySnapshot(): Snapshot {
  return { version: 1, user: null, books: [], segments: [], progress: [], cards: [], attempts: [] };
}

function load(): Snapshot {
  if (typeof localStorage === 'undefined') return emptySnapshot();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptySnapshot();
    const parsed = JSON.parse(raw) as Snapshot;
    if (parsed.version !== 1) return emptySnapshot();
    return { ...emptySnapshot(), ...parsed };
  } catch {
    return emptySnapshot();
  }
}

function persist(snapshot: Snapshot) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Quota or private mode: the app still works for this session.
  }
}

export function createMemoryStore(): Store {
  let snapshot = load();
  const userId = 'demo-user';

  const save = () => persist(snapshot);
  const upsert = <T extends { id: string }>(list: T[], item: T): T[] => {
    const index = list.findIndex((entry) => entry.id === item.id);
    if (index === -1) return [...list, item];
    const next = [...list];
    next[index] = item;
    return next;
  };

  return {
    kind: 'memory',

    async init() {
      if (!snapshot.user) {
        const seed = buildSeedData(Date.now());
        snapshot = {
          version: 1,
          user: seed.user,
          books: seed.books,
          segments: seed.segments,
          progress: [],
          cards: seed.cards,
          attempts: [],
        };
        save();
      }
    },

    async currentUser() {
      return { id: userId, name: 'Demo reader', email: 'demo@readtheory.local' };
    },

    async listBooks(): Promise<BookSummary[]> {
      return summarizeBooks(snapshot.books, snapshot.segments, snapshot.progress);
    },

    async getBook(bookId) {
      return snapshot.books.find((book) => book.id === bookId) ?? null;
    },

    async listSegments(bookId) {
      return snapshot.segments
        .filter((segment) => segment.bookId === bookId)
        .sort((a, b) => a.sequenceIndex - b.sequenceIndex);
    },

    async getSegment(segmentId) {
      const segment = snapshot.segments.find((entry) => entry.id === segmentId) ?? null;
      if (!segment || segment.payload) return segment;
      // Lazy enrichment: a segment stored without a payload (e.g. written by an
      // older build) gets one the first time it is opened.
      const payload = buildHeuristicPayload({
        content: segment.content,
        chapterTitle: segment.chapterTitle,
        segmentIndex: segment.sequenceIndex,
      });
      segment.payload = payload;
      save();
      return segment;
    },

    async saveBook({ book, segments }) {
      snapshot.books = upsert(snapshot.books, book);
      for (const segment of segments) snapshot.segments = upsert(snapshot.segments, segment);
      save();
    },

    async savePayload(segmentId, payload) {
      const segment = snapshot.segments.find((entry) => entry.id === segmentId);
      if (!segment) return;
      const checked = validatePayload(payload);
      if (!checked.ok) return;
      segment.payload = checked.payload;
      segment.updatedAt = Date.now();
      snapshot.segments = upsert(snapshot.segments, segment);
      save();
    },

    async getProgress(_userId, segmentId) {
      return snapshot.progress.find((entry) => entry.segmentId === segmentId) ?? null;
    },

    async listProgress(_userId, bookId) {
      return snapshot.progress.filter((entry) => entry.bookId === bookId);
    },

    async saveProgress(progress) {
      snapshot.progress = upsert(snapshot.progress, progress);
      save();
    },

    async dueCards(_userId, now, limit = 20) {
      return snapshot.cards
        .filter((card) => card.dueAt <= now)
        .sort((a, b) => a.dueAt - b.dueAt)
        .slice(0, limit);
    },

    async saveCard(card) {
      snapshot.cards = upsert(snapshot.cards, card);
      save();
    },

    async upsertCards(cards) {
      for (const card of cards) {
        if (!snapshot.cards.some((entry) => entry.id === card.id)) snapshot.cards.push(card);
      }
      save();
    },

    async recordAttempt(input) {
      snapshot.attempts.push({
        id: `${input.segmentId}-${input.kind}-${input.at}`,
        userId: input.userId,
        segmentId: input.segmentId,
        kind: input.kind,
        score: input.score,
        total: input.total,
        detail: input.detail ?? null,
        createdAt: input.at,
      });
      save();
    },

    async stats(_userId, now): Promise<LibraryStats> {
      const completed = snapshot.progress.filter((entry) => entry.completed);
      const completedIds = new Set(completed.map((entry) => entry.segmentId));
      const wordsRead = snapshot.segments
        .filter((segment) => completedIds.has(segment.id))
        .reduce((sum, segment) => sum + segment.wordCount, 0);
      const scores = completed
        .filter((entry) => entry.quizScore !== null && entry.quizTotal)
        .map((entry) => (entry.quizScore as number) / (entry.quizTotal as number));

      return {
        books: snapshot.books.length,
        segmentsRead: completed.length,
        minutesRead: Math.round(wordsRead / 200),
        dueCards: snapshot.cards.filter((card) => card.dueAt <= now).length,
        averageQuizScore:
          scores.length === 0 ? null : scores.reduce((sum, value) => sum + value, 0) / scores.length,
      };
    },
  };
}

/** Only used by the machines' tests and the ingest screen. */
export type { LearningPayload, SessionStage };
