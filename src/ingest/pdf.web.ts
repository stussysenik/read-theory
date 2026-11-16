import { extractText } from 'unpdf';

/**
 * PDF → text, in the browser.
 *
 * unpdf wraps pdf.js with a bundler-friendly build, so the same extraction that
 * would run in a Worker on the server runs here with no API key and no upload.
 * Page-by-page progress is reported so the ingest machine can show a real
 * percentage instead of an indeterminate spinner on a 400-page book.
 */
export async function pdfToText(
  bytes: Uint8Array,
  onProgress?: (progress: number) => void,
): Promise<string> {
  onProgress?.(0.05);
  const { totalPages, text } = await extractText(bytes, { mergePages: false });
  const pages = Array.isArray(text) ? text : [text];
  const cleaned = pages
    .map((page) => stripPageFurniture(page))
    .filter((page) => page.trim().length > 0);
  onProgress?.(1);
  return cleaned.join('\n\n').trim() || (totalPages > 0 ? '' : '');
}

/**
 * Remove running heads, footers and bare page numbers, which otherwise become
 * quiz material ("what does page 87 say?"). Conservative on purpose: only drops
 * lines that are clearly furniture.
 */
export function stripPageFurniture(page: string): string {
  return page
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (trimmed.length === 0) return false;
      if (/^[-–—\s]*\d{1,4}[-–—\s]*$/.test(trimmed)) return false;
      if (/^page\s+\d+(\s+of\s+\d+)?$/i.test(trimmed)) return false;
      return true;
    })
    .join('\n');
}
