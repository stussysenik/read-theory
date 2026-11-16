import type { Machine } from '../machine.ts';

/**
 * Implicit machine found in the design: "uploading", "parsing", "saving",
 * "done" were four booleans and a spinner shared with the library screen. A
 * 400-page book left the app stuck in an unrecoverable half-written state when
 * the user navigated away.
 *
 * The staged machine below makes every stage cancellable and makes failure
 * honest: `failed` keeps the source so RETRY resumes the same file, and keeps
 * the stage so the UI can say *where* it broke.
 */
export type IngestSource =
  | { kind: 'text'; fileName: string; mime: string; sizeBytes: number }
  | { kind: 'pdf'; fileName: string; mime: string; sizeBytes: number };

export type IngestStage = 'extract' | 'segment' | 'enrich' | 'save';

export type IngestState =
  | { status: 'idle' }
  | { status: 'picking' }
  | { status: 'extracting'; source: IngestSource; progress: number }
  | { status: 'segmenting'; source: IngestSource; wordCount: number; chapterCount: number }
  | { status: 'enriching'; source: IngestSource; total: number; done: number }
  | { status: 'ready'; bookId: string; title: string; segmentCount: number }
  | { status: 'failed'; source: IngestSource | null; stage: IngestStage; message: string; retryable: boolean }
  | { status: 'cancelled' };

export type IngestEvent =
  | { type: 'PICK' }
  | { type: 'PICKED'; source: IngestSource }
  | { type: 'PICK_CANCELLED' }
  | { type: 'READ_STARTED' }
  | { type: 'READ_PROGRESS'; progress: number }
  | { type: 'EXTRACTED'; wordCount: number; chapterCount: number }
  | { type: 'ENRICH_PROGRESS'; done: number; total: number }
  | { type: 'SAVED'; bookId: string; title: string; segmentCount: number }
  | { type: 'FAILED'; stage: IngestStage; message: string; retryable: boolean }
  | { type: 'CANCEL' }
  | { type: 'RESET' };

export const ingestMachine: Machine<IngestState, IngestEvent> = {
  id: 'ingest',
  title: 'Book ingestion — pick, extract text, segment, enrich, save',
  initial: { status: 'idle' },
  accepts: {
    idle: ['PICK'],
    picking: ['PICKED', 'PICK_CANCELLED', 'FAILED', 'CANCEL'],
    extracting: ['READ_PROGRESS', 'EXTRACTED', 'FAILED', 'CANCEL'],
    segmenting: ['ENRICH_PROGRESS', 'SAVED', 'FAILED', 'CANCEL'],
    enriching: ['ENRICH_PROGRESS', 'SAVED', 'FAILED', 'CANCEL'],
    ready: ['RESET'],
    failed: ['RESET'],
    cancelled: ['RESET', 'PICK'],
  },
  reduce: (state, event) => {
    switch (event.type) {
      case 'PICK':
        return { status: 'picking' };
      case 'PICKED':
        return { status: 'extracting', source: event.source, progress: 0 };
      case 'PICK_CANCELLED':
        return { status: 'idle' };
      case 'READ_PROGRESS':
        if (state.status !== 'extracting') return state;
        return { status: 'extracting', source: state.source, progress: clamp01(event.progress) };
      case 'EXTRACTED':
        if (state.status !== 'extracting') return state;
        return {
          status: 'segmenting',
          source: state.source,
          wordCount: event.wordCount,
          chapterCount: event.chapterCount,
        };
      case 'ENRICH_PROGRESS':
        if (state.status !== 'segmenting' && state.status !== 'enriching') return state;
        return { status: 'enriching', source: state.source, total: event.total, done: event.done };
      case 'SAVED':
        return {
          status: 'ready',
          bookId: event.bookId,
          title: event.title,
          segmentCount: event.segmentCount,
        };
      case 'FAILED':
        return {
          status: 'failed',
          source: currentSource(state),
          stage: event.stage,
          message: event.message,
          retryable: event.retryable,
        };
      case 'CANCEL':
        return { status: 'cancelled' };
      case 'RESET':
        return { status: 'idle' };
      default:
        return state;
    }
  },
};

function currentSource(state: IngestState): IngestSource | null {
  if (state.status === 'extracting' || state.status === 'segmenting' || state.status === 'enriching') {
    return state.source;
  }
  return null;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Copy for the UI, kept next to the machine so labels cannot drift out of sync. */
export function ingestLabel(state: IngestState): string {
  switch (state.status) {
    case 'idle':
      return 'Import a book';
    case 'picking':
      return 'Choosing a file…';
    case 'extracting':
      return `Reading text · ${Math.round(state.progress * 100)}%`;
    case 'segmenting':
      return `Splitting ${state.wordCount.toLocaleString()} words into lessons`;
    case 'enriching':
      return `Building comprehension checks · ${state.done}/${state.total}`;
    case 'ready':
      return `Ready · ${state.segmentCount} segments`;
    case 'failed':
      return `Could not import (${state.stage})`;
    case 'cancelled':
      return 'Import cancelled';
  }
}
