import * as DocumentPicker from 'expo-document-picker';

import type { IngestSource } from '../domain/machines/ingest.ts';
import { IngestError } from './build.ts';
import { pdfToText } from './pdf';
import { readBytes, readText } from './readFile';

/**
 * The only file-aware module in the app. Everything above it works on strings.
 *
 * Adding a format means adding a branch here — never a branch in a screen.
 */
export type ExtractedFile = {
  source: IngestSource;
  text: string;
  pages: number | null;
};

const ACCEPTED = ['text/plain', 'text/markdown', 'application/pdf', 'text/html'];

export async function pickAndExtract(
  onProgress: (progress: number) => void,
): Promise<ExtractedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ACCEPTED,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0];
  const name = asset.name ?? 'Untitled';
  const mime = asset.mimeType ?? guessMime(name);
  const isPdf = mime === 'application/pdf' || name.toLowerCase().endsWith('.pdf');

  const source: IngestSource = {
    kind: isPdf ? 'pdf' : 'text',
    fileName: name,
    mime,
    sizeBytes: asset.size ?? 0,
  };

  onProgress(0.01);

  if (isPdf) {
    const bytes = await readBytes(asset);
    const text = await pdfToText(bytes, onProgress);
    if (text.trim().length === 0) {
      throw new IngestError('empty', 'This PDF has no text layer — it looks scanned. OCR it first.');
    }
    return { source, text, pages: null };
  }

  let text = await readText(asset);
  if (mime === 'text/html' || name.toLowerCase().endsWith('.html')) {
    text = htmlToText(text);
  }
  onProgress(1);
  if (text.trim().length === 0) {
    throw new IngestError('empty', 'That file has no readable text.');
  }
  return { source, text, pages: null };
}

export function guessMime(name: string): string {
  const extension = name.toLowerCase().split('.').pop() ?? '';
  if (extension === 'pdf') return 'application/pdf';
  if (extension === 'md' || extension === 'markdown') return 'text/markdown';
  if (extension === 'html' || extension === 'htm') return 'text/html';
  return 'text/plain';
}

/** Minimal HTML → text, enough for Project Gutenberg style pages. */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|br)>/gi, '\n\n')
    .replace(/<h[1-6][^>]*>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
