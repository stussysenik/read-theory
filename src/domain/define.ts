/**
 * Tap-to-define, using the Free Dictionary API (no key, no backend).
 *
 * Deliberately failure-tolerant: a word the dictionary does not know is a
 * non-event in a reading session, never an error dialog. Results are cached in
 * memory for the session because a book repeats its vocabulary constantly.
 */
export type Definition = {
  word: string;
  phonetic: string | null;
  meanings: { partOfSpeech: string; definition: string }[];
};

const cache = new Map<string, Definition | null>();
const MAX_MEANINGS = 3;

export async function defineWord(rawWord: string): Promise<Definition | null> {
  const word = rawWord.toLowerCase().replace(/[^a-z’'-]/g, '');
  if (word.length < 2) return null;
  if (cache.has(word)) return cache.get(word) ?? null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) {
      cache.set(word, null);
      return null;
    }
    const json = (await response.json()) as DictionaryEntry[];
    const definition = parseEntry(word, json);
    cache.set(word, definition);
    return definition;
  } catch {
    cache.set(word, null);
    return null;
  }
}

type DictionaryEntry = {
  word?: string;
  phonetic?: string;
  phonetics?: { text?: string }[];
  meanings?: { partOfSpeech?: string; definitions?: { definition?: string }[] }[];
};

export function parseEntry(word: string, entries: unknown): Definition | null {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const meanings: Definition['meanings'] = [];
  let phonetic: string | null = null;

  for (const entry of entries as DictionaryEntry[]) {
    if (!phonetic) phonetic = entry.phonetic ?? entry.phonetics?.find((item) => item.text)?.text ?? null;
    for (const meaning of entry.meanings ?? []) {
      const definition = meaning.definitions?.[0]?.definition;
      if (!definition) continue;
      meanings.push({
        partOfSpeech: meaning.partOfSpeech ?? 'unknown',
        definition,
      });
      if (meanings.length >= MAX_MEANINGS) break;
    }
    if (meanings.length >= MAX_MEANINGS) break;
  }

  if (meanings.length === 0) return null;
  return { word, phonetic, meanings };
}
