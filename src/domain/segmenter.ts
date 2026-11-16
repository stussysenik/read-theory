import { contentWords, countWords, splitSentences } from './text.ts';

/**
 * Heading-aware, sentence-safe segmentation.
 *
 * The naive version of this app split text every 1,000 characters, which cut
 * sentences in half mid-word and produced quizzes about fragments. This version
 * respects chapter headings first, paragraph breaks second, sentences third, so
 * every segment is something a human could actually be quizzed on.
 *
 * It is pure and synchronous on purpose: `ingest` drives it in stages and can
 * report progress per segment.
 */

export type Block =
  | { kind: 'heading'; text: string; level: number }
  | { kind: 'paragraph'; text: string };

export type DraftSegment = {
  index: number;
  chapterTitle: string | null;
  content: string;
  wordCount: number;
};

export type SegmentOptions = {
  targetWords?: number;
  minWords?: number;
  maxWords?: number;
};

export const DEFAULT_SEGMENT_OPTIONS: Required<SegmentOptions> = {
  targetWords: 650,
  minWords: 180,
  maxWords: 1100,
};

const CHAPTER_PATTERN =
  /^(chapter|part|book|section|lecture|essay|act|scene)\b[\s.:—–-]*([ivxlcdm]+|\d+|[a-z]+)?/i;

/**
 * Detect markdown headings, `CHAPTER IV` style lines and short all-caps title
 * lines. Requires the line to be short and not end in a sentence stop, so a
 * shouted sentence is never mistaken for a heading.
 */
export function isHeading(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length === 0 || trimmed.length > 90) return false;
  if (/^#{1,6}\s+/.test(trimmed)) return true;
  if (CHAPTER_PATTERN.test(trimmed)) return true;
  const words = trimmed.split(/\s+/);
  if (words.length > 9) return false;
  return /[A-Z]/.test(trimmed) && trimmed === trimmed.toUpperCase() && !/[.!?]$/.test(trimmed);
}

export function stripHeadingMarkup(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Turn raw extracted text into headings + paragraphs. */
export function parseBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flush = () => {
    const text = paragraph.join(' ').replace(/\s+/g, ' ').trim();
    if (text.length > 0) blocks.push({ kind: 'paragraph', text });
    paragraph = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      flush();
      continue;
    }
    if (isHeading(trimmed)) {
      flush();
      const level = trimmed.startsWith('#') ? (trimmed.match(/^#+/)?.[0].length ?? 1) : 1;
      blocks.push({ kind: 'heading', text: stripHeadingMarkup(trimmed), level });
      continue;
    }
    paragraph.push(trimmed);
  }
  flush();
  return blocks;
}

export function segment(raw: string, options: SegmentOptions = {}): DraftSegment[] {
  const opts = { ...DEFAULT_SEGMENT_OPTIONS, ...options };
  const blocks = parseBlocks(raw);
  const segments: DraftSegment[] = [];

  let chapterTitle: string | null = blocks.find((block) => block.kind === 'heading')?.text ?? null;
  let pending: string[] = [];
  let pendingWords = 0;

  const push = () => {
    if (pendingWords === 0) return;
    const content = pending.join('\n\n').trim();
    segments.push({
      index: segments.length,
      chapterTitle,
      content,
      wordCount: countWords(content),
    });
    pending = [];
    pendingWords = 0;
  };

  for (const block of blocks) {
    if (block.kind === 'heading') {
      // A heading only opens a new segment if we already have real content;
      // otherwise it just titles the segment we are building.
      if (pendingWords >= opts.minWords) push();
      chapterTitle = block.text;
      continue;
    }

    const words = countWords(block.text);
    if (words > opts.maxWords) {
      // A single wall of text (common in PDFs). Break it on sentence
      // boundaries near the target size instead of truncating.
      for (const chunk of splitLongParagraph(block.text, opts)) {
        pending.push(chunk.text);
        pendingWords += chunk.words;
        if (pendingWords >= opts.targetWords) push();
      }
      continue;
    }

    pending.push(block.text);
    pendingWords += words;
    if (pendingWords >= opts.targetWords) push();
  }
  push();

  // Merge a runt final segment into its predecessor rather than shipping a
  // two-sentence "lesson".
  if (segments.length > 1) {
    const last = segments[segments.length - 1];
    if (last.wordCount < opts.minWords) {
      const previous = segments[segments.length - 2];
      segments.pop();
      segments.pop();
      const merged = `${previous.content}\n\n${last.content}`;
      segments.push({
        index: segments.length,
        chapterTitle: previous.chapterTitle,
        content: merged,
        wordCount: countWords(merged),
      });
    }
  }

  return segments.map((item, index) => ({ ...item, index }));
}

function splitLongParagraph(
  text: string,
  opts: Required<SegmentOptions>,
): { text: string; words: number }[] {
  const sentences = splitSentences(text);
  if (sentences.length <= 1) {
    // Nothing to break on: hard-wrap on word boundaries as a last resort.
    const words = text.split(/\s+/);
    const chunks: { text: string; words: number }[] = [];
    for (let i = 0; i < words.length; i += opts.targetWords) {
      const slice = words.slice(i, i + opts.targetWords);
      chunks.push({ text: slice.join(' '), words: slice.length });
    }
    return chunks;
  }
  const chunks: { text: string; words: number }[] = [];
  let buffer: string[] = [];
  let words = 0;
  for (const sentence of sentences) {
    const sentenceWords = countWords(sentence);
    if (words > 0 && words + sentenceWords > opts.targetWords) {
      chunks.push({ text: buffer.join(' '), words });
      buffer = [];
      words = 0;
    }
    buffer.push(sentence);
    words += sentenceWords;
  }
  if (buffer.length > 0) chunks.push({ text: buffer.join(' '), words });
  return chunks;
}

/** Cheap keyword fingerprint of a book, used for search and book cards. */
export function keywords(raw: string, limit = 8): string[] {
  const counts = new Map<string, number>();
  for (const word of contentWords(raw)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}
