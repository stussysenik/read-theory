import { buildHeuristicPayload, type LearningPayload } from '../domain/learning.ts';
import { DEMO_USER, SEED_BOOKS } from './seed.ts';
import type { Book, Card, Segment, User } from './types.ts';

/**
 * One factory for the demo library, so the SQLite store and the web store seed
 * byte-identical content. Everything here is deterministic given `now`.
 */
export type SeedData = {
  user: User;
  books: Book[];
  segments: Segment[];
  cards: Card[];
};

export function buildSeedData(now: number): SeedData {
  const user: User = {
    id: DEMO_USER.id,
    email: DEMO_USER.email,
    name: DEMO_USER.name,
    readingLevel: DEMO_USER.readingLevel,
    createdAt: now,
    updatedAt: now,
  };

  const books: Book[] = [];
  const segments: Segment[] = [];
  const cards: Card[] = [];

  SEED_BOOKS.forEach((seed, bookOrder) => {
    const wordCount = seed.segments.reduce((sum, item) => sum + countWords(item.content), 0);
    books.push({
      id: seed.id,
      userId: user.id,
      title: seed.title,
      author: seed.author,
      source: 'seed',
      status: 'ready',
      totalSegments: seed.segments.length,
      wordCount,
      // Stagger creation times so the shelf has a stable, non-random order.
      createdAt: now - bookOrder * 60_000,
      updatedAt: now - bookOrder * 60_000,
    });

    seed.segments.forEach((item, index) => {
      const payload: LearningPayload =
        seed.curated?.[index] ??
        buildHeuristicPayload({
          content: item.content,
          chapterTitle: item.chapterTitle,
          segmentIndex: index,
        });

      segments.push({
        id: `${seed.id}-s${index}`,
        bookId: seed.id,
        sequenceIndex: index,
        chapterTitle: item.chapterTitle,
        content: item.content,
        wordCount: countWords(item.content),
        payload,
        createdAt: now,
        updatedAt: now,
      });

      // Seed a single vocabulary card per segment from its primer, which is
      // enough to make the review screen real without flooding the queue.
      const entry = payload.primer.vocabulary[0];
      if (entry) {
        cards.push({
          id: `${seed.id}-s${index}-vocab`,
          userId: user.id,
          segmentId: `${seed.id}-s${index}`,
          kind: 'vocab',
          prompt: `What does “${entry.term}” mean here?`,
          answer: entry.gloss,
          context: entry.inContext,
          ease: 2.5,
          intervalDays: 0,
          reps: 0,
          lapses: 0,
          dueAt: now,
          updatedAt: now,
        });
      }
    });
  });

  return { user, books, segments, cards };
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}
