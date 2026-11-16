// Text primitives shared by the segmenter and the learning-payload builder.
// Pure string functions only — no I/O — so they are cheap to test and reuse on
// the server later.

const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'st',
  'vs',
  'etc',
  'e.g',
  'i.e',
  'cf',
  'vol',
  'pp',
  'no',
]);

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}

const STOPWORDS = new Set(
  (
    'a an the and or but if then than that this these those of in on at to for from by with without into onto ' +
    'as is are was were be been being am do does did doing have has had having it its it’s i you he she they we ' +
    'me him her them us my your his their our not no nor so such very can could may might must shall should will ' +
    'would about above after again against all any because before below between both during each few more most ' +
    'other over same some too under until up down out off only own just also there here when where which who whom ' +
    'why how what while upon within yet one two three first last thus hence therefore however indeed perhaps'
  ).split(' '),
);

export function isStopword(word: string): boolean {
  return STOPWORDS.has(word.toLowerCase().replace(/[^a-z’'-]/g, ''));
}

/** Content words, lowercased, used for overlap scoring and cloze targets. */
export function contentWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z’'-]{2,}/g) ?? []).filter((word) => !isStopword(word));
}

export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) return [];

  const sentences: string[] = [];
  let buffer = '';

  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i];
    // Never start a sentence with the whitespace that followed the previous one.
    if (buffer.length === 0 && char === ' ') continue;
    buffer += char;
    if (char !== '.' && char !== '!' && char !== '?') continue;

    const next = normalized[i + 1];
    if (next !== undefined && next !== ' ') continue;

    const tail = buffer.trimEnd();
    const lastWord = (tail.slice(0, -1).match(/([A-Za-z.]+)$/)?.[1] ?? '').toLowerCase();
    if (char === '.' && (ABBREVIATIONS.has(lastWord) || /^[a-z]$/.test(lastWord))) {
      continue;
    }
    if (tail.length > 0) sentences.push(tail);
    buffer = '';
  }

  const rest = buffer.trim();
  if (rest.length > 0) sentences.push(rest);
  return sentences.filter((sentence) => sentence.length > 0);
}

/** Jaccard-free overlap: share of `needle` content words present in `haystack`. */
export function overlap(needle: string, haystack: string): number {
  const target = new Set(contentWords(needle));
  if (target.size === 0) return 0;
  const pool = new Set(contentWords(haystack));
  let hits = 0;
  for (const word of target) if (pool.has(word)) hits += 1;
  return hits / target.size;
}

export function titleCase(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}
