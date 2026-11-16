import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildBook, IngestError, titleFromFileName } from '../src/ingest/build.ts';
import { validatePayload } from '../src/domain/learning.ts';

const text = `# The Art of Reading

Reading is not a single act but a stack of them: seeing words, hearing their order, and holding a claim in mind long enough to test it.

## Attention

Attention is the scarce resource. A reader who cannot hold a sentence in mind for two seconds is not reading, but decoding. The difference shows up the moment a text asks for inference.

Every hour of practice compounds, and the compounding is invisible until it is not.`;

test('a text file becomes a book with valid, playable segments', () => {
  const built = buildBook({
    title: 'The Art of Reading',
    text,
    source: 'text',
    userId: 'demo-user',
    now: 1_700_000_000_000,
    bookId: 'book-test',
  });

  assert.equal(built.book.totalSegments, built.segments.length);
  assert.ok(built.segments.length >= 1);
  assert.equal(built.book.status, 'ready');
  assert.equal(built.book.source, 'text');
  assert.equal(built.segments[0].bookId, 'book-test');
  assert.equal(built.segments[0].id, 'book-test-s0');
  assert.deepEqual(
    built.segments.map((segment) => segment.sequenceIndex),
    built.segments.map((_, index) => index),
  );

  for (const segment of built.segments) {
    assert.ok(segment.payload, 'every saved segment ships with a payload');
    const checked = validatePayload(segment.payload);
    assert.equal(checked.ok, true, checked.ok ? '' : checked.errors.join('; '));
  }
});

test('empty and micro texts fail loudly instead of creating an empty book', () => {
  const base = { title: 'x', source: 'text' as const, userId: 'u', now: 1 };

  assert.throws(
    () => buildBook({ ...base, text: '   \n\n  ' }),
    (error: unknown) => error instanceof IngestError && error.code === 'empty',
  );

  assert.throws(
    () => buildBook({ ...base, text: 'Too short.' }),
    (error: unknown) => error instanceof IngestError && error.code === 'too-short',
  );
});

test('file names become readable titles', () => {
  assert.equal(titleFromFileName('the_art-of_reading.pdf'), 'the art of reading');
  assert.equal(titleFromFileName('notes.md'), 'notes');
  assert.equal(titleFromFileName('no-extension'), 'no extension');
});
