import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DAY_MS, GRADE_OPTIONS, clampEase, describeInterval, newCard, schedule } from '../src/domain/srs.ts';
import { gradeSummary } from '../src/domain/grading.ts';

const now = Date.UTC(2026, 0, 1);

test('a new card is due immediately', () => {
  const card = newCard(now);
  assert.equal(card.dueAt, now);
  assert.equal(card.reps, 0);
  assert.equal(card.ease, 2.5);
});

test('good grades expand the interval 1 → 6 → scaled', () => {
  let card = newCard(now);
  card = schedule(card, 4, now);
  assert.equal(card.intervalDays, 1);
  card = schedule(card, 4, now);
  assert.equal(card.intervalDays, 6);
  card = schedule(card, 4, now);
  assert.ok(card.intervalDays > 6);
  assert.equal(card.dueAt, now + card.intervalDays * DAY_MS);
});

test('a lapse resets reps, counts a lapse and clamps ease', () => {
  let card = newCard(now);
  card = schedule(card, 5, now);
  card = schedule(card, 5, now);
  const lapsed = schedule(card, 0, now);
  assert.equal(lapsed.reps, 0);
  assert.equal(lapsed.lapses, 1);
  assert.equal(lapsed.intervalDays, 1);
  assert.ok(lapsed.ease >= 1.3);
});

test('ease never leaves its bounds and survives NaN', () => {
  assert.equal(clampEase(99), 3.2);
  assert.equal(clampEase(0), 1.3);
  assert.equal(clampEase(Number.NaN), 2.5);
});

test('scheduling is deterministic', () => {
  const card = newCard(now);
  assert.deepEqual(schedule(card, 3, now), schedule(card, 3, now));
});

test('interval copy is human', () => {
  assert.equal(describeInterval(newCard(now), now), 'today');
  assert.equal(describeInterval(schedule(newCard(now), 4, now), now), 'tomorrow');
});

test('the review UI has exactly four grades and one is a failure', () => {
  assert.equal(GRADE_OPTIONS.length, 4);
  assert.equal(GRADE_OPTIONS.filter((option) => option.grade < 3).length, 1);
});

test('summary grading rewards the thesis and cites evidence', () => {
  const segment =
    'Attention is the whole of the work. The mind is like a fire that must be fed with dry wood. It is not events that disturb people, but their judgements about events. Remove the opinion and the injury is gone.';
  const thesis = 'Attention is trainable work, and judgements rather than events cause our distress.';
  const good = gradeSummary({
    summary:
      'The author argues that attention is the work itself because the mind must be fed clear thoughts, and that judgements about events, not events, cause distress.',
    segment,
    thesis,
    rubric: ['name the claim'],
  });
  assert.ok(good.score > 0.6);
  assert.equal(good.passed, true);
  assert.ok(good.evidence.length > 0);
  assert.ok(good.evidence.every((sentence) => segment.includes(sentence)));

  const weak = gradeSummary({ summary: 'It is about attention.', segment, thesis, rubric: ['name the claim'] });
  assert.ok(weak.score < good.score);
  assert.equal(weak.passed, false);
  assert.ok(weak.feedback.some((line) => /short/i.test(line)));

  const offTopic = gradeSummary({
    summary:
      'This passage is about a completely unrelated topic involving shipping lanes, tariffs and municipal water systems in the nineteenth century.',
    segment,
    thesis,
    rubric: ['name the claim'],
  });
  assert.equal(offTopic.passed, false);
});

test('grading never returns a score outside 0..1', () => {
  for (const summary of ['', 'x', 'attention '.repeat(200)]) {
    const result = gradeSummary({ summary, segment: 'Attention is work.', thesis: 'Attention is work.', rubric: [] });
    assert.ok(result.score >= 0 && result.score <= 1);
  }
});
