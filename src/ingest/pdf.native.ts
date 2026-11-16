import { IngestError } from './build.ts';

/**
 * Native PDF extraction is deliberately unimplemented rather than faked.
 *
 * pdf.js needs a DOM and no React Native build of it can decode content streams
 * on device today, so the honest options are a server extractor or a native OCR
 * module. Both plug in here without touching a screen: return the text and the
 * rest of the pipeline is unchanged.
 */
export async function pdfToText(): Promise<string> {
  throw new IngestError(
    'unsupported',
    'PDF text extraction runs in the web build. On device, import a .txt/.md file or paste the text — or point this module at a server extractor.',
  );
}
