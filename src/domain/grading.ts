import type { GradeResult } from './machines/grading.ts';
import { contentWords, countWords, overlap, splitSentences } from './text.ts';

/**
 * Written-summary grading.
 *
 * Two graders, one contract (`GradeResult`):
 * - `rubric` runs fully offline and is what the prototype ships with. It is
 *   deliberately transparent: it can be argued with, which is better than a
 *   confident black box.
 * - `remote` is the same contract filled by an LLM through the enricher module.
 *
 * Citation discipline: whatever produced the score must also produce verbatim
 * evidence sentences from the segment, so the learner can check the machine.
 */
export type SummaryInput = {
  summary: string;
  segment: string;
  thesis: string;
  rubric: string[];
};

export function gradeSummary({ summary, segment, thesis, rubric }: SummaryInput): GradeResult {
  const feedback: string[] = [];
  const words = countWords(summary);
  const sentences = splitSentences(segment);

  const thesisOverlap = overlap(thesis, summary);
  const conceptCoverage = overlap(summary, segment);

  let score = 0;
  if (words >= 12) score += 0.2;
  if (words >= 25) score += 0.1;
  if (words <= 120) score += 0.1;
  score += Math.min(0.35, thesisOverlap * 0.5);
  score += Math.min(0.25, conceptCoverage * 0.35);

  if (words < 12) feedback.push('Too short to judge comprehension — aim for two full sentences.');
  if (thesisOverlap < 0.2) {
    feedback.push('The core claim of the passage is missing. Say what the author is arguing, not what the topic is.');
  }
  if (conceptCoverage < 0.15) {
    feedback.push('Use the passage’s own key terms so the summary is anchored in the text.');
  }
  if (/\b(is|are|was|were)\b/i.test(summary) && !/\bbecause\b|\bso\b|\btherefore\b|\bwhich\b/i.test(summary)) {
    feedback.push('Add a reason: comprehension shows up in cause and effect, not just restatement.');
  }
  if (feedback.length === 0) {
    feedback.push('Clear, specific summary. This is the level of compression the quiz is training.');
  }

  const evidence = topEvidenceSentences(summary, sentences, 2);
  const clamped = Math.max(0, Math.min(1, score));

  return {
    score: Math.round(clamped * 100) / 100,
    passed: clamped >= 0.6,
    feedback: [`Rubric: ${rubric.join(' · ')}`, ...feedback],
    evidence,
    gradedBy: 'rubric',
  };
}

/** Sentences from the source that best support the learner's claim. */
export function topEvidenceSentences(summary: string, sentences: string[], limit = 2): string[] {
  return sentences
    .map((sentence) => ({ sentence, score: overlap(summary, sentence) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.sentence);
}

/** Fraction of the segment's key terms the learner actually touched. */
export function coverage(summary: string, segment: string): number {
  const unique = new Set(contentWords(segment));
  if (unique.size === 0) return 0;
  const used = contentWords(summary).filter((word) => unique.has(word));
  return Math.min(1, new Set(used).size / Math.min(unique.size, 40));
}
