import type { SessionStage } from '../domain/machines/session.ts';
import type { LearningPayload } from '../domain/learning.ts';

/**
 * The store speaks in these plain records — never in Drizzle rows or SQL
 * strings. Screens, machines and tests depend on this vocabulary only, which is
 * why the native (SQLite) and web (in-memory) stores are interchangeable.
 */

export type User = {
  id: string;
  email: string;
  name: string;
  readingLevel: string;
  createdAt: number;
  updatedAt: number;
};

export type Book = {
  id: string;
  userId: string;
  title: string;
  author: string;
  source: 'seed' | 'text' | 'pdf';
  status: 'ready' | 'processing' | 'failed';
  totalSegments: number;
  wordCount: number;
  createdAt: number;
  updatedAt: number;
};

export type Segment = {
  id: string;
  bookId: string;
  sequenceIndex: number;
  chapterTitle: string | null;
  content: string;
  wordCount: number;
  payload: LearningPayload | null;
  createdAt: number;
  updatedAt: number;
};

export type Progress = {
  id: string;
  userId: string;
  bookId: string;
  segmentId: string;
  stage: SessionStage;
  completed: boolean;
  quizScore: number | null;
  quizTotal: number | null;
  summaryText: string | null;
  lastOpenedAt: number;
  updatedAt: number;
};

export type Card = {
  id: string;
  userId: string;
  segmentId: string;
  kind: 'recall' | 'vocab';
  prompt: string;
  answer: string;
  context: string | null;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: number;
  updatedAt: number;
};

export type Attempt = {
  id: string;
  userId: string;
  segmentId: string;
  kind: 'quiz' | 'summary' | 'cloze';
  score: number;
  total: number;
  detail: string | null;
  createdAt: number;
};

/** What the library shelf needs to render one card. */
export type BookSummary = {
  book: Book;
  completedSegments: number;
  /** Index of the segment the learner should continue at. */
  nextSegmentIndex: number;
  lastOpenedAt: number | null;
};

export type ReaderProgress = {
  segment: Segment;
  progress: Progress | null;
  /** 1-based position for "Segment 3 of 12". */
  position: number;
  total: number;
};

export type LibraryStats = {
  books: number;
  segmentsRead: number;
  minutesRead: number;
  dueCards: number;
  averageQuizScore: number | null;
};
