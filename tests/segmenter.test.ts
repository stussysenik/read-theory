import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_SEGMENT_OPTIONS, isHeading, parseBlocks, segment } from '../src/domain/segmenter.ts';
import { countWords, splitSentences } from '../src/domain/text.ts';

const book = `# Meditations

Book Two

The first thing to say is that a person must keep their own mind in order before they attempt the order of the world. Every hour of the day is an opportunity to practice this, and nothing external can take it away.

## On attention

Attention is the whole of the work. The mind is like a fire that must be fed with dry wood, which is to say with clear and simple thoughts, and it must be kept away from the damp wood of rumour and complaint.

It is not events that disturb people, but their judgements about events. When someone insults you, the insult is not the injury; the injury is your opinion that you have been injured. Remove the opinion and the injury is gone.

# Book Three

You have power over your mind, not outside events. Realise this, and you will find strength.`;

test('headings are detected without swallowing shouted sentences', () => {
  assert.equal(isHeading('# Book Two'), true);
  assert.equal(isHeading('CHAPTER IV'), true);
  assert.equal(isHeading('ON ATTENTION'), true);
  assert.equal(isHeading('STOP. LOOK BOTH WAYS BEFORE YOU CROSS.'), false);
  assert.equal(isHeading('a normal sentence of prose that keeps going'), false);
});

test('blocks separate headings from paragraphs', () => {
  const blocks = parseBlocks(book);
  assert.equal(blocks[0].kind, 'heading');
  assert.equal(blocks.filter((block) => block.kind === 'heading').length, 4);
  assert.ok(blocks.every((block) => block.text.trim().length > 0));
});

test('segments respect chapter titles and word budgets', () => {
  const segments = segment(book, { targetWords: 60, minWords: 25, maxWords: 120 });
  assert.ok(segments.length >= 2);
  assert.deepEqual(
    segments.map((item) => item.index),
    segments.map((_, index) => index),
  );
  for (const item of segments) {
    assert.ok(item.wordCount > 0);
    assert.equal(item.wordCount, countWords(item.content));
    assert.ok(item.wordCount <= DEFAULT_SEGMENT_OPTIONS.maxWords);
  }
  const titles = segments.map((item) => item.chapterTitle);
  assert.ok(titles.every((title) => typeof title === 'string' && title.length > 0));
  assert.ok(titles.includes('Book Two'));
  assert.ok(titles.includes('On attention'));
});

test('a runt final segment merges into its predecessor', () => {
  const segments = segment(book, { targetWords: 200, minWords: 150, maxWords: 400 });
  const last = segments[segments.length - 1];
  assert.ok(last.wordCount >= 150 || segments.length === 1, 'no two-sentence lesson at the end');
});

test('a wall of text is split on sentence boundaries, never mid-word', () => {
  const wall = Array.from({ length: 60 }, (_, index) => `Sentence number ${index} explains one small piece of the argument.`).join(' ');
  const segments = segment(wall, { targetWords: 80, minWords: 20, maxWords: 120 });
  assert.ok(segments.length >= 5);
  for (const item of segments) {
    assert.match(item.content.trim(), /\.$/);
    assert.ok(!/\s\s/.test(item.content));
  }
});

test('sentence splitting survives abbreviations and decimals', () => {
  const sentences = splitSentences('Dr. Smith arrived at 3.5 seconds past noon. He left. Why?');
  assert.equal(sentences.length, 3);
  assert.equal(sentences[2], 'Why?');
});
