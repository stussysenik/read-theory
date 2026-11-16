/**
 * Local DDL, applied on every boot (all statements are IF NOT EXISTS).
 *
 * Why hand-written instead of the generated migrator: the app must boot on a
 * phone with no bundler tricks, and `drizzle-orm/expo-sqlite/migrator` needs a
 * journal file required at build time. These statements are the same SQL
 * `drizzle-kit generate` produces for `./schema.ts`; keep them in step.
 *
 * Turso is migrated with `npm run db:push` (drizzle-kit) instead — see README.
 */
export const SCHEMA_VERSION = 1;

export const DDL = /* sql */ `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  reading_level TEXT NOT NULL DEFAULT 'intermediate',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email);

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT 'Unknown',
  source TEXT NOT NULL DEFAULT 'text',
  status TEXT NOT NULL DEFAULT 'ready',
  total_segments INTEGER NOT NULL DEFAULT 0,
  word_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS books_user_idx ON books (user_id, updated_at);

CREATE TABLE IF NOT EXISTS segments (
  id TEXT PRIMARY KEY NOT NULL,
  book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
  sequence_index INTEGER NOT NULL,
  chapter_title TEXT,
  content TEXT NOT NULL,
  word_count INTEGER NOT NULL DEFAULT 0,
  payload TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS segments_book_order_idx ON segments (book_id, sequence_index);

CREATE TABLE IF NOT EXISTS progress (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  segment_id TEXT NOT NULL REFERENCES segments (id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'primer',
  completed INTEGER NOT NULL DEFAULT 0,
  quiz_score REAL,
  quiz_total INTEGER,
  summary_text TEXT,
  last_opened_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS progress_user_segment_idx ON progress (user_id, segment_id);
CREATE INDEX IF NOT EXISTS progress_user_book_idx ON progress (user_id, book_id);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  segment_id TEXT NOT NULL REFERENCES segments (id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'recall',
  prompt TEXT NOT NULL,
  answer TEXT NOT NULL,
  context TEXT,
  ease REAL NOT NULL DEFAULT 2.5,
  interval_days REAL NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  due_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS cards_user_segment_kind_idx ON cards (user_id, segment_id, kind);
CREATE INDEX IF NOT EXISTS cards_due_idx ON cards (user_id, due_at);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  segment_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  score REAL NOT NULL,
  total REAL NOT NULL DEFAULT 0,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_user_idx ON attempts (user_id, created_at);
`;
