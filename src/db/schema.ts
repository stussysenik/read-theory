import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * One schema, two homes:
 * - on device: expo-sqlite (offline-first, instant reads)
 * - in the cloud: Turso/libSQL (the same SQL, replicated at the edge)
 *
 * Because the DDL in `./migrations.ts` is generated from these tables, the
 * device database and Turso can never silently diverge.
 */

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  readingLevel: text('reading_level').notNull().default('intermediate'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => [uniqueIndex('users_email_idx').on(table.email)]);

export const books = sqliteTable('books', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  title: text('title').notNull(),
  author: text('author').notNull().default('Unknown'),
  /** seed | text | pdf */
  source: text('source').notNull().default('text'),
  /** ready | processing | failed */
  status: text('status').notNull().default('ready'),
  totalSegments: integer('total_segments').notNull().default(0),
  wordCount: integer('word_count').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => [index('books_user_idx').on(table.userId, table.updatedAt)]);

export const segments = sqliteTable('segments', {
  id: text('id').primaryKey(),
  bookId: text('book_id')
    .notNull()
    .references(() => books.id, { onDelete: 'cascade' }),
  sequenceIndex: integer('sequence_index').notNull(),
  chapterTitle: text('chapter_title'),
  content: text('content').notNull(),
  wordCount: integer('word_count').notNull().default(0),
  /** JSON LearningPayload; null until generated. */
  payload: text('payload'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => [uniqueIndex('segments_book_order_idx').on(table.bookId, table.sequenceIndex)]);

export const progress = sqliteTable('progress', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  bookId: text('book_id').notNull(),
  segmentId: text('segment_id')
    .notNull()
    .references(() => segments.id, { onDelete: 'cascade' }),
  /** primer | reading | checkpoint | quiz | summary | complete */
  stage: text('stage').notNull().default('primer'),
  completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
  quizScore: real('quiz_score'),
  quizTotal: integer('quiz_total'),
  summaryText: text('summary_text'),
  lastOpenedAt: integer('last_opened_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => [
  uniqueIndex('progress_user_segment_idx').on(table.userId, table.segmentId),
  index('progress_user_book_idx').on(table.userId, table.bookId),
]);

export const cards = sqliteTable('cards', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  segmentId: text('segment_id')
    .notNull()
    .references(() => segments.id, { onDelete: 'cascade' }),
  /** recall (comprehension) | vocab */
  kind: text('kind').notNull().default('recall'),
  prompt: text('prompt').notNull(),
  answer: text('answer').notNull(),
  context: text('context'),
  ease: real('ease').notNull().default(2.5),
  intervalDays: real('interval_days').notNull().default(0),
  reps: integer('reps').notNull().default(0),
  lapses: integer('lapses').notNull().default(0),
  dueAt: integer('due_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => [
  uniqueIndex('cards_user_segment_kind_idx').on(table.userId, table.segmentId, table.kind),
  index('cards_due_idx').on(table.userId, table.dueAt),
]);

export const attempts = sqliteTable('attempts', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  segmentId: text('segment_id').notNull(),
  /** quiz | summary | cloze */
  kind: text('kind').notNull(),
  score: real('score').notNull(),
  total: real('total').notNull().default(0),
  detail: text('detail'),
  createdAt: integer('created_at').notNull(),
}, (table) => [index('attempts_user_idx').on(table.userId, table.createdAt)]);

export type UserRow = typeof users.$inferSelect;
export type BookRow = typeof books.$inferSelect;
export type SegmentRow = typeof segments.$inferSelect;
export type ProgressRow = typeof progress.$inferSelect;
export type CardRow = typeof cards.$inferSelect;
export type AttemptRow = typeof attempts.$inferSelect;
