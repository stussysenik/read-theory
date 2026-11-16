/**
 * Typed fallback (see src/data/createStore.ts for the same pattern).
 * Metro picks `pdf.web.ts` on web and `pdf.native.ts` on device.
 */
export { pdfToText } from './pdf.web.ts';
