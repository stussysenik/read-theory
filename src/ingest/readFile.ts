/**
 * Typed fallback (see src/data/createStore.ts for the same pattern).
 * Metro picks `readFile.web.ts` on web and `readFile.native.ts` on device.
 */
export { readBytes, readText } from './readFile.web.ts';
