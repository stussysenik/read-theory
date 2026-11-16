import { buildHeuristicPayload, normalizePayload, validatePayload, type LearningPayload } from '../domain/learning.ts';

/**
 * Enrichment: how a segment of raw text becomes a lesson.
 *
 * Order of preference:
 * 1. a curated payload shipped with the demo library (highest quality),
 * 2. a remote model through `EXPO_PUBLIC_ENRICH_URL`, if configured,
 * 3. the deterministic rule-based generator (always available, offline).
 *
 * The remote contract is just JSON: POST { title, chapterTitle, content } and
 * receive a `LearningPayload`. Anything that fails validation falls back to
 * rules rather than showing a broken quiz.
 */
export type EnricherInput = {
  title: string;
  chapterTitle: string | null;
  content: string;
  segmentIndex: number;
};

export type EnrichResult = { payload: LearningPayload; source: 'remote' | 'heuristic'; note?: string };

export async function enrichSegment(input: EnricherInput): Promise<EnrichResult> {
  const endpoint = process.env.EXPO_PUBLIC_ENRICH_URL;
  if (!endpoint) {
    return {
      payload: buildHeuristicPayload(input),
      source: 'heuristic',
      note: 'Rule-based checks. Set EXPO_PUBLIC_ENRICH_URL for inference-level questions.',
    };
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: input.title,
        chapterTitle: input.chapterTitle,
        content: input.content,
        segmentIndex: input.segmentIndex,
      }),
    });
    if (!response.ok) throw new Error(`enricher responded ${response.status}`);
    const json = (await response.json()) as unknown;
    const checked = validatePayload(json);
    if (!checked.ok) {
      return {
        payload: buildHeuristicPayload(input),
        source: 'heuristic',
        note: `Remote payload rejected: ${checked.errors.slice(0, 2).join('; ')}`,
      };
    }
    return { payload: normalizePayload({ ...checked.payload, generatedBy: 'remote' }, input), source: 'remote' };
  } catch (cause) {
    return {
      payload: buildHeuristicPayload(input),
      source: 'heuristic',
      note: cause instanceof Error ? `Remote enrichment unavailable (${cause.message})` : undefined,
    };
  }
}
