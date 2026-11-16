import { countWords } from '../domain/text.ts';
import { segment as segmentText } from '../domain/segmenter.ts';
import { buildHeuristicPayload } from '../domain/learning.ts';
import type { Book, Segment } from '../data/types.ts';

/**
 * Pure "text in, book out" builder.
 *
 * The ingest screen owns picking and reading files; everything after the bytes
 * arrive is here, so it can be unit tested without a device, a database or a
 * network. This is the seam a server-side parser would plug into later.
 */
export type BuildInput = {
  title: string;
  author?: string;
  text: string;
  source: Book['source'];
  userId: string;
  now: number;
  bookId?: string;
};

export type BuiltBook = { book: Book; segments: Segment[] };

/** Below this, there is no argument to comprehend. */
export const MIN_BOOK_WORDS = 40;

export class IngestError extends Error {
  readonly code: 'empty' | 'too-short' | 'unsupported';
  constructor(code: 'empty' | 'too-short' | 'unsupported', message: string) {
    super(message);
    this.name = 'IngestError';
    this.code = code;
  }
}

export function buildBook(input: BuildInput): BuiltBook {
  const text = input.text.replace(/\u0000/g, '').trim();
  if (text.length === 0) {
    throw new IngestError('empty', 'That file has no selectable text. Scanned PDFs need OCR first.');
  }

  // A lesson needs something to comprehend. Under ~40 words there is no claim
  // to test, so reject it instead of generating a quiz about a fragment.
  const totalWords = countWords(text);
  if (totalWords < MIN_BOOK_WORDS) {
    throw new IngestError(
      'too-short',
      `That text is ${totalWords} words — about ${MIN_BOOK_WORDS} are needed for a reading session.`,
    );
  }

  const drafts = segmentText(text);
  if (drafts.length === 0) {
    throw new IngestError('too-short', 'That text is too short to build a reading session from.');
  }

  const bookId = input.bookId ?? `book-${input.now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const wordCount = drafts.reduce((sum, draft) => sum + draft.wordCount, 0);

  const book: Book = {
    id: bookId,
    userId: input.userId,
    title: input.title.trim() || 'Untitled',
    author: input.author?.trim() || 'Unknown',
    source: input.source,
    status: 'ready',
    totalSegments: drafts.length,
    wordCount,
    createdAt: input.now,
    updatedAt: input.now,
  };

  const segments: Segment[] = drafts.map((draft) => ({
    id: `${bookId}-s${draft.index}`,
    bookId,
    sequenceIndex: draft.index,
    chapterTitle: draft.chapterTitle,
    content: draft.content,
    wordCount: draft.wordCount,
    payload: buildHeuristicPayload({
      content: draft.content,
      chapterTitle: draft.chapterTitle,
      segmentIndex: draft.index,
    }),
    createdAt: input.now,
    updatedAt: input.now,
  }));

  return { book, segments };
}

/** Human estimate for the progress copy ("about 9 min of reading"). */
export function readingMinutes(text: string): number {
  return Math.max(1, Math.round(countWords(text) / 200));
}

export function titleFromFileName(fileName: string): string {
  return fileName
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
