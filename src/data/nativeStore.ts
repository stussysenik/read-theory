import { and, asc, count, desc, eq, lte } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';

import { DDL } from '../db/migrations.ts';
import * as schema from '../db/schema.ts';
import type { LearningPayload } from '../domain/learning.ts';
import type { SessionStage } from '../domain/machines/session.ts';
import { buildSeedData } from './seedFactory.ts';
import type { Store } from './store.ts';
import { pickNextIndex, summarizeBooks } from './store.ts';
import type { Book, BookSummary, Card, LibraryStats, Progress, Segment } from './types.ts';

/**
 * The device database. Drizzle is used rather than raw SQL so the Turso client
 * can run the same queries with only the driver swapped.
 *
 * SQLite is the source of truth while reading: every write is local and
 * instant, and the sync machine pushes rows to Turso afterwards.
 */
export function createNativeStore(): Store {
  let database: SQLite.SQLiteDatabase | null = null;
  let db: ReturnType<typeof drizzle<typeof schema>> | null = null;
  const userId = 'demo-user';

  async function connect() {
    if (db) return db;
    database = await SQLite.openDatabaseAsync('readtheory.db');
    await database.execAsync(DDL);
    db = drizzle(database, { schema });
    return db;
  }

  return {
    kind: 'sqlite',

    async init() {
      const client = await connect();
      const [{ value: bookCount }] = await client.select({ value: count() }).from(schema.books);
      if (bookCount > 0) return;

      const seed = buildSeedData(Date.now());
      await client.insert(schema.users).values(seed.user).onConflictDoNothing();
      await client.insert(schema.books).values(seed.books);
      await client
        .insert(schema.segments)
        .values(
          seed.segments.map((segment) => ({
            ...segment,
            payload: segment.payload ? JSON.stringify(segment.payload) : null,
          })),
        );
      await client.insert(schema.cards).values(seed.cards);
    },

    async currentUser() {
      return { id: userId, name: 'Demo reader', email: 'demo@readtheory.local' };
    },

    async listBooks(): Promise<BookSummary[]> {
      const client = await connect();
      const [books, segments, progress] = await Promise.all([
        client.select().from(schema.books).orderBy(desc(schema.books.updatedAt)),
        client.select().from(schema.segments).orderBy(asc(schema.segments.sequenceIndex)),
        client.select().from(schema.progress).where(eq(schema.progress.userId, userId)),
      ]);
      return summarizeBooks(
        books as Book[],
        segments.map(toSegment),
        progress.map(toProgress),
      );
    },

    async getBook(bookId) {
      const client = await connect();
      const [row] = await client.select().from(schema.books).where(eq(schema.books.id, bookId));
      return (row as Book | undefined) ?? null;
    },

    async listSegments(bookId) {
      const client = await connect();
      const rows = await client
        .select()
        .from(schema.segments)
        .where(eq(schema.segments.bookId, bookId))
        .orderBy(asc(schema.segments.sequenceIndex));
      return rows.map(toSegment);
    },

    async getSegment(segmentId) {
      const client = await connect();
      const [row] = await client.select().from(schema.segments).where(eq(schema.segments.id, segmentId));
      return row ? toSegment(row) : null;
    },

    async saveBook({ book, segments }) {
      const client = await connect();
      await client.insert(schema.books).values(book).onConflictDoUpdate({
        target: schema.books.id,
        set: {
          title: book.title,
          author: book.author,
          totalSegments: book.totalSegments,
          wordCount: book.wordCount,
          status: book.status,
          updatedAt: book.updatedAt,
        },
      });
      if (segments.length === 0) return;
      await client.insert(schema.segments).values(
        segments.map((segment) => ({
          ...segment,
          payload: segment.payload ? JSON.stringify(segment.payload) : null,
        })),
      );
    },

    async savePayload(segmentId, payload) {
      const client = await connect();
      await client
        .update(schema.segments)
        .set({ payload: JSON.stringify(payload), updatedAt: Date.now() })
        .where(eq(schema.segments.id, segmentId));
    },

    async getProgress(_userId, segmentId) {
      const client = await connect();
      const [row] = await client
        .select()
        .from(schema.progress)
        .where(and(eq(schema.progress.userId, userId), eq(schema.progress.segmentId, segmentId)));
      return row ? toProgress(row) : null;
    },

    async listProgress(_userId, bookId) {
      const client = await connect();
      const rows = await client
        .select()
        .from(schema.progress)
        .where(and(eq(schema.progress.userId, userId), eq(schema.progress.bookId, bookId)));
      return rows.map(toProgress);
    },

    async saveProgress(progress) {
      const client = await connect();
      await client
        .insert(schema.progress)
        .values(progress)
        .onConflictDoUpdate({
          target: [schema.progress.userId, schema.progress.segmentId],
          set: {
            stage: progress.stage,
            completed: progress.completed,
            quizScore: progress.quizScore,
            quizTotal: progress.quizTotal,
            summaryText: progress.summaryText,
            lastOpenedAt: progress.lastOpenedAt,
            updatedAt: progress.updatedAt,
          },
        });
    },

    async dueCards(_userId, now, limit = 20) {
      const client = await connect();
      const rows = await client
        .select()
        .from(schema.cards)
        .where(and(eq(schema.cards.userId, userId), lte(schema.cards.dueAt, now)))
        .orderBy(asc(schema.cards.dueAt))
        .limit(limit);
      return rows as Card[];
    },

    async saveCard(card) {
      const client = await connect();
      await client
        .insert(schema.cards)
        .values(card)
        .onConflictDoUpdate({
          target: [schema.cards.userId, schema.cards.segmentId, schema.cards.kind],
          set: {
            ease: card.ease,
            intervalDays: card.intervalDays,
            reps: card.reps,
            lapses: card.lapses,
            dueAt: card.dueAt,
            updatedAt: card.updatedAt,
          },
        });
    },

    async upsertCards(cards) {
      if (cards.length === 0) return;
      const client = await connect();
      await client.insert(schema.cards).values(cards).onConflictDoNothing();
    },

    async recordAttempt(input) {
      const client = await connect();
      await client.insert(schema.attempts).values({
        id: `${input.segmentId}-${input.kind}-${input.at}`,
        userId: input.userId,
        segmentId: input.segmentId,
        kind: input.kind,
        score: input.score,
        total: input.total,
        detail: input.detail ?? null,
        createdAt: input.at,
      });
    },

    async stats(_userId, now): Promise<LibraryStats> {
      const client = await connect();
      const [books, allSegments, progress, due] = await Promise.all([
        client.select().from(schema.books).where(eq(schema.books.userId, userId)),
        client.select().from(schema.segments),
        client.select().from(schema.progress).where(eq(schema.progress.userId, userId)),
        client
          .select({ value: count() })
          .from(schema.cards)
          .where(and(eq(schema.cards.userId, userId), lte(schema.cards.dueAt, now))),
      ]);

      const completed = progress.filter((entry) => entry.completed);
      const completedIds = new Set(completed.map((entry) => entry.segmentId));
      const wordsRead = allSegments
        .filter((segment) => completedIds.has(segment.id))
        .reduce((sum, segment) => sum + segment.wordCount, 0);
      const scores = completed
        .filter((entry) => entry.quizScore !== null && entry.quizTotal)
        .map((entry) => (entry.quizScore as number) / (entry.quizTotal as number));

      return {
        books: books.length,
        segmentsRead: completed.length,
        minutesRead: Math.round(wordsRead / 200),
        dueCards: Number(due[0]?.value ?? 0),
        averageQuizScore:
          scores.length === 0 ? null : scores.reduce((sum, value) => sum + value, 0) / scores.length,
      };
    },
  };

  function toSegment(row: schema.SegmentRow): Segment {
    return {
      id: row.id,
      bookId: row.bookId,
      sequenceIndex: row.sequenceIndex,
      chapterTitle: row.chapterTitle,
      content: row.content,
      wordCount: row.wordCount,
      payload: parsePayload(row.payload),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  function toProgress(row: schema.ProgressRow): Progress {
    return {
      ...row,
      stage: row.stage as SessionStage,
      completed: Boolean(row.completed),
    };
  }
}

export function parsePayload(raw: string | null): LearningPayload | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LearningPayload;
  } catch {
    return null;
  }
}

export { pickNextIndex };
