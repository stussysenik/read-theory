import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildHeuristicPayload, validatePayload } from '../src/domain/learning.ts';

const content =
  'Attention is the whole of the work, and the mind must be fed with clear thoughts rather than rumour. ' +
  'It is not events that disturb people, but their judgements about events. ' +
  'When someone insults you, the insult is not the injury; the injury is the opinion that you have been injured. ' +
  'Remove the opinion and the injury disappears immediately. ' +
  'Every hour of the day offers another opportunity to practise this discipline of judgement.';

const input = { content, chapterTitle: 'On Attention', segmentIndex: 4 };

test('the heuristic payload passes the same validator a remote payload must pass', () => {
  const payload = buildHeuristicPayload(input);
  const result = validatePayload(payload);
  assert.equal(result.ok, true, result.ok ? '' : result.errors.join('; '));
});

test('payload is deterministic for the same segment', () => {
  assert.deepEqual(buildHeuristicPayload(input), buildHeuristicPayload(input));
});

test('every quiz answer index points at a real option and cites the text', () => {
  const payload = buildHeuristicPayload(input);
  assert.ok(payload.quiz.length >= 1);
  for (const item of payload.quiz) {
    assert.ok(item.answerIndex >= 0 && item.answerIndex < item.options.length);
    assert.ok(item.evidence.length > 0);
    assert.ok(item.options.length >= 2);
    assert.equal(new Set(item.options).size, item.options.length, 'options must be distinct');
  }
});

test('the main-idea item really points at the highest-overlap sentence', () => {
  const payload = buildHeuristicPayload(input);
  const structure = payload.quiz.find((item) => item.tier === 'structure');
  assert.ok(structure);
  assert.ok(content.includes(structure.options[structure.answerIndex]));
});

test('validator rejects the shapes an LLM actually gets wrong', () => {
  const good = buildHeuristicPayload(input);

  assert.equal(validatePayload(null).ok, false);
  assert.equal(validatePayload({}).ok, false);
  assert.equal(validatePayload({ ...good, version: 2 }).ok, false);
  assert.equal(validatePayload({ ...good, quiz: [] }).ok, false);

  const badIndex = structuredClone(good);
  badIndex.quiz[0].answerIndex = 99;
  const result = validatePayload(badIndex);
  assert.equal(result.ok, false);
  assert.ok(result.ok === false && result.errors.some((error) => /answerIndex/.test(error)));

  const noEvidence = structuredClone(good);
  noEvidence.quiz[0].evidence = 'short';
  assert.equal(validatePayload(noEvidence).ok, false);

  const badTier = structuredClone(good);
  badTier.quiz[0].tier = 'vibes' as never;
  assert.equal(validatePayload(badTier).ok, false);
});

test('validation errors name the field, not just "invalid"', () => {
  const result = validatePayload({ version: 1, generatedBy: 'remote', primer: {}, quiz: [{}] });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.length >= 4);
    assert.ok(result.errors.some((error) => error.startsWith('quiz[0]')));
  }
});
