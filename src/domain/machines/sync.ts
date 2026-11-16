import type { Machine } from '../machine.ts';

/**
 * Implicit machine: offline-first has a state the first draft pretended did not
 * exist ("not configured / offline / mid-flight"). Without naming it, the UI
 * either lied ("Saved to cloud") or hid the truth. Turso is optional in this
 * prototype, so `local_only` is a first-class, honest state.
 */
export type SyncState =
  | { status: 'local_only'; reason: string }
  | { status: 'idle'; lastSyncedAt: number | null }
  | { status: 'syncing'; lastSyncedAt: number | null; step: 'push' | 'pull' }
  | { status: 'synced'; lastSyncedAt: number; pushed: number; pulled: number }
  | { status: 'offline'; lastSyncedAt: number | null; message: string }
  | { status: 'error'; lastSyncedAt: number | null; message: string };

export type SyncEvent =
  | { type: 'CONFIG_MISSING'; reason: string }
  | { type: 'CONFIGURED' }
  | { type: 'START' }
  | { type: 'STEP'; step: 'push' | 'pull' }
  | { type: 'DONE'; at: number; pushed: number; pulled: number }
  | { type: 'OFFLINE'; message: string }
  | { type: 'ERROR'; message: string };

export const syncMachine: Machine<SyncState, SyncEvent> = {
  id: 'sync',
  title: 'Local-first sync — push local rows to Turso, pull remote rows back',
  initial: { status: 'local_only', reason: 'Turso is not configured in this build.' },
  accepts: {
    local_only: ['CONFIGURED'],
    idle: ['START', 'CONFIG_MISSING'],
    syncing: ['STEP', 'DONE', 'OFFLINE', 'ERROR'],
    synced: ['START', 'CONFIG_MISSING'],
    offline: ['START', 'CONFIG_MISSING'],
    error: ['START', 'CONFIG_MISSING'],
  },
  reduce: (state, event) => {
    switch (event.type) {
      case 'CONFIG_MISSING':
        return { status: 'local_only', reason: event.reason };
      case 'CONFIGURED':
        return { status: 'idle', lastSyncedAt: lastSyncOf(state) };
      case 'START':
        return { status: 'syncing', lastSyncedAt: lastSyncOf(state), step: 'push' };
      case 'STEP':
        if (state.status !== 'syncing') return state;
        return { status: 'syncing', lastSyncedAt: state.lastSyncedAt, step: event.step };
      case 'DONE':
        if (state.status !== 'syncing') return state;
        return {
          status: 'synced',
          lastSyncedAt: event.at,
          pushed: event.pushed,
          pulled: event.pulled,
        };
      case 'OFFLINE':
        return { status: 'offline', lastSyncedAt: lastSyncOf(state), message: event.message };
      case 'ERROR':
        return { status: 'error', lastSyncedAt: lastSyncOf(state), message: event.message };
    }
  },
};

function lastSyncOf(state: SyncState): number | null {
  if (state.status === 'syncing' || state.status === 'offline' || state.status === 'error') {
    return state.lastSyncedAt;
  }
  if (state.status === 'idle') return state.lastSyncedAt;
  if (state.status === 'synced') return state.lastSyncedAt;
  return null;
}

export function syncLabel(state: SyncState): string {
  switch (state.status) {
    case 'local_only':
      return 'Saved on this device';
    case 'idle':
      return state.lastSyncedAt ? 'Ready to sync' : 'Not synced yet';
    case 'syncing':
      return state.step === 'push' ? 'Uploading progress…' : 'Downloading progress…';
    case 'synced':
      return `Synced · ${state.pushed} up, ${state.pulled} down`;
    case 'offline':
      return 'Offline — saved on this device';
    case 'error':
      return `Sync failed: ${state.message}`;
  }
}
