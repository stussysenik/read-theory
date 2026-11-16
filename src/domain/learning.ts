import { contentWords, countWords, overlap, splitSentences, titleCase } from './text.ts';

/**
 * The learning payload is the contract between "a segment of text" and "a
 * lesson". It is the only shape the UI knows how to render, which means the
 * prototype's rule-based generator and a future LLM enricher are
 * interchangeable — and `validatePayload` is the single gate between them.
 *
 * AX note: one file defines the contract, its validator, and its generators, so
 * an agent changing quiz shape only has to read one file.
 */

export type QuizTier = 'literal' | 'inference' | 'structure';

export type VocabEntry = {
  term: string;
  /** A definition when known; otherwise the strategy prompt for defining it. */
  gloss: string;
  /** The sentence the term appeared in, always verbatim. */
  inContext: string;
};

export type QuizItem = {
  id: string;
  tier: QuizTier;
  stem: string;
  options: string[];
  answerIndex: number;
  /** Why the answer is right — shown after answering, never before. */
  rationale: string;
  /** Verbatim sentence from the segment backing the answer. */
  evidence: string;
};

export type ClozeItem = {
  /** A verbatim sentence with one span replaced by `____`. */
  sentence: string;
  answer: string;
  options: string[];
};

export type LearningPayload = {
  version: 1;
  generatedBy: 'heuristic' | 'remote';
  primer: {
    hook: string;
    guidingQuestion: string;
    vocabulary: VocabEntry[];
  };
  checkpoint: {
    prompt: string;
    cloze: ClozeItem;
  };
  quiz: QuizItem[];
  summary: {
    thesis: string;
    rubric: string[];
  };
};

export const TIER_LABELS: Record<QuizTier, string> = {
  literal: 'Recall',
  inference: 'Inference',
  structure: 'Structure',
};

export const TIER_HINTS: Record<QuizTier, string> = {
  literal: 'What the text says',
  inference: 'What the text implies',
  structure: 'How the text is built',
};

export type GenerateInput = {
  content: string;
  chapterTitle: string | null;
  segmentIndex: number;
};

export function buildHeuristicPayload(input: GenerateInput): LearningPayload {
  const { content } = input;
  const sentences = splitSentences(content).filter((sentence) => countWords(sentence) >= 6);
  const fallback = content.trim().slice(0, 400);
  const mainIdea = pickMainIdea(sentences, content);
  const vocabulary = pickVocabulary(sentences, content, 3);
  const cloze = buildCloze(sentences, mainIdea);

  return {
    version: 1,
    generatedBy: 'heuristic',
    primer: {
      hook: firstClause(mainIdea || fallback),
      guidingQuestion: `Before reading: what do you expect this passage to argue about ${
        topicOf(content) || 'its subject'
      }?`,
      vocabulary,
    },
    checkpoint: {
      prompt: 'Pause. In one line, predict where the author goes next — then check yourself.',
      cloze,
    },
    quiz: [
      ...(cloze ? [clozeAsQuiz(cloze, input.segmentIndex)] : []),
      mainIdeaItem(sentences, mainIdea, input.segmentIndex),
      detailItem(sentences, content, input.segmentIndex),
    ].filter((item): item is QuizItem => item !== null),
    summary: {
      thesis: mainIdea || firstClause(fallback),
      rubric: [
        'Name the author’s main claim',
        'Include one supporting detail from the text',
        'Use at least one key term from the passage',
      ],
    },
  };
}

function pickMainIdea(sentences: string[], content: string): string {
  let best = '';
  let bestScore = -1;
  for (const sentence of sentences) {
    const positionBias = 1 - sentences.indexOf(sentence) / Math.max(1, sentences.length) / 2;
    const score = overlap(sentence, content) * positionBias;
    if (score > bestScore) {
      bestScore = score;
      best = sentence;
    }
  }
  return best;
}

function pickVocabulary(sentences: string[], content: string, limit: number): VocabEntry[] {
  const counts = new Map<string, number>();
  for (const word of contentWords(content)) counts.set(word, (counts.get(word) ?? 0) + 1);

  const candidates = [...counts.entries()]
    .filter(([word]) => word.length >= 7)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
    .slice(0, limit * 3);

  const entries: VocabEntry[] = [];
  for (const [word] of candidates) {
    const sentence = sentences.find((item) => new RegExp(`\\b${escapeRegex(word)}\\b`, 'i').test(item));
    if (!sentence) continue;
    if (entries.some((entry) => entry.term === word)) continue;
    entries.push({
      term: word,
      gloss: 'Define this in your own words before you continue.',
      inContext: sentence,
    });
    if (entries.length >= limit) break;
  }
  return entries;
}

function buildCloze(sentences: string[], mainIdea: string): ClozeItem {
  const target = mainIdea || sentences[0] || '';
  const words = target.split(/\s+/);
  const candidateIndex = words.findIndex((word) => word.length >= 6 && /^[A-Za-z]+$/.test(word));
  if (candidateIndex === -1 || words.length < 6) {
    return { sentence: target || '—', answer: '', options: [] };
  }
  const answer = words[candidateIndex].replace(/[^A-Za-z]/g, '');
  const masked = [...words];
  masked[candidateIndex] = '____';
  const distractors = contentWords(target)
    .filter((word) => word !== answer.toLowerCase() && word.length >= 5)
    .slice(0, 2)
    .map(titleCase);

  return {
    sentence: masked.join(' '),
    answer,
    options: shuffleDeterministic([answer, ...distractors], answer.length),
  };
}

function clozeAsQuiz(cloze: ClozeItem, segmentIndex: number): QuizItem | null {
  if (!cloze.answer || cloze.options.length < 2) return null;
  return {
    id: `s${segmentIndex}-cloze`,
    tier: 'literal',
    stem: 'Which word completes the sentence?',
    options: cloze.options,
    answerIndex: Math.max(0, cloze.options.indexOf(cloze.answer)),
    rationale: 'The passage states this exactly; recall the wording, not the gist.',
    evidence: cloze.sentence.replace('____', cloze.answer),
  };
}

function mainIdeaItem(sentences: string[], mainIdea: string, segmentIndex: number): QuizItem | null {
  const distractors = sentences.filter((sentence) => sentence !== mainIdea).slice(-3);
  if (!mainIdea || distractors.length < 2) return null;
  const options = shuffleDeterministic([mainIdea, ...distractors], segmentIndex + 7);
  return {
    id: `s${segmentIndex}-structure`,
    tier: 'structure',
    stem: 'Which sentence carries the main claim of this passage?',
    options,
    answerIndex: options.indexOf(mainIdea),
    rationale: 'The main claim is the sentence the rest of the passage supports.',
    evidence: mainIdea,
  };
}

function detailItem(sentences: string[], content: string, segmentIndex: number): QuizItem | null {
  const sentence = sentences.find((item) => countWords(item) >= 8) ?? sentences[0];
  if (!sentence) return null;
  const words = sentence.split(/\s+/);
  const targetIndex = words.findIndex((word) => /^[A-Z][a-z]{3,}$/.test(word) && !isSentenceStart(words, word));
  if (targetIndex === -1) return null;

  const truth = sentence;
  const swapped = [...words];
  const replacement = contentWords(content).find(
    (word) => word.length > 4 && word.toLowerCase() !== words[targetIndex].toLowerCase(),
  );
  if (!replacement) return null;
  swapped[targetIndex] = titleCase(replacement);
  const lie = swapped.join(' ');

  const options = shuffleDeterministic([truth, lie], segmentIndex + 3);
  return {
    id: `s${segmentIndex}-literal`,
    tier: 'literal',
    stem: 'Which statement matches the passage exactly?',
    options,
    answerIndex: options.indexOf(truth),
    rationale: 'One option preserves the passage’s wording; the other swaps a key term.',
    evidence: truth,
  };
}

function isSentenceStart(words: string[], word: string): boolean {
  return words[0] === word;
}

function firstClause(text: string): string {
  const sentence = splitSentences(text)[0] ?? text;
  return sentence.trim().slice(0, 220);
}

function topicOf(content: string): string {
  const counts = new Map<string, number>();
  for (const word of contentWords(content)) counts.set(word, (counts.get(word) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  return top;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Deterministic shuffle so the same segment always produces the same option
 * order. Determinism matters for tests and for the learner's memory between
 * sessions (a re-answer should not silently ask a different question).
 */
function shuffleDeterministic<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = (seed * 2654435761) % 2147483647 || 1;
  for (let i = result.length - 1; i > 0; i -= 1) {
    state = (state * 48271) % 2147483647;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Structural validation: the one gate every payload must pass, local or remote. */
export type ValidationResult =
  | { ok: true; payload: LearningPayload }
  | { ok: false; errors: string[] };

export function validatePayload(value: unknown): ValidationResult {
  const errors: string[] = [];
  const payload = value as Partial<LearningPayload> | null;

  if (!payload || typeof payload !== 'object') return { ok: false, errors: ['payload is not an object'] };
  if (payload.version !== 1) errors.push('version must be 1');
  if (payload.generatedBy !== 'heuristic' && payload.generatedBy !== 'remote') {
    errors.push('generatedBy must be "heuristic" or "remote"');
  }

  const primer = payload.primer;
  if (!primer || typeof primer.guidingQuestion !== 'string' || primer.guidingQuestion.length < 10) {
    errors.push('primer.guidingQuestion is missing');
  }
  if (!primer || !Array.isArray(primer.vocabulary)) errors.push('primer.vocabulary must be an array');
  else {
    primer.vocabulary.slice(0, 6).forEach((entry, index) => {
      if (typeof entry?.term !== 'string' || entry.term.length === 0) {
        errors.push(`primer.vocabulary[${index}].term is missing`);
      }
    });
  }

  if (!payload.checkpoint || typeof payload.checkpoint.prompt !== 'string') {
    errors.push('checkpoint.prompt is missing');
  }

  const quiz = payload.quiz;
  if (!Array.isArray(quiz) || quiz.length === 0) {
    errors.push('quiz must contain at least one item');
  } else {
    quiz.forEach((item, index) => {
      if (!item || typeof item.stem !== 'string' || item.stem.length < 8) {
        errors.push(`quiz[${index}].stem is too short`);
      }
      if (!Array.isArray(item?.options) || item.options.length < 2) {
        errors.push(`quiz[${index}].options needs at least 2 choices`);
        return;
      }
      if (
        typeof item.answerIndex !== 'number' ||
        item.answerIndex < 0 ||
        item.answerIndex >= item.options.length
      ) {
        errors.push(`quiz[${index}].answerIndex is out of range`);
      }
      if (item.tier !== 'literal' && item.tier !== 'inference' && item.tier !== 'structure') {
        errors.push(`quiz[${index}].tier is invalid`);
      }
      if (typeof item.evidence !== 'string' || item.evidence.length < 10) {
        errors.push(`quiz[${index}].evidence must quote the segment`);
      }
    });
  }

  if (!payload.summary || typeof payload.summary.thesis !== 'string') {
    errors.push('summary.thesis is missing');
  }
  if (!payload.summary || !Array.isArray(payload.summary.rubric)) {
    errors.push('summary.rubric must be an array');
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, payload: payload as LearningPayload };
}

/** Repair a payload that is structurally sound but missing optional pieces. */
export function normalizePayload(payload: LearningPayload, input: GenerateInput): LearningPayload {
  const fallback = buildHeuristicPayload(input);
  return {
    ...payload,
    primer: {
      hook: payload.primer.hook || fallback.primer.hook,
      guidingQuestion: payload.primer.guidingQuestion || fallback.primer.guidingQuestion,
      vocabulary: payload.primer.vocabulary.length > 0 ? payload.primer.vocabulary : fallback.primer.vocabulary,
    },
    checkpoint: payload.checkpoint?.cloze ? payload.checkpoint : fallback.checkpoint,
    summary: {
      thesis: payload.summary.thesis || fallback.summary.thesis,
      rubric: payload.summary.rubric.length > 0 ? payload.summary.rubric : fallback.summary.rubric,
    },
  };
}
