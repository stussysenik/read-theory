import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

export type Shortcut = {
  /** Lower-case key, or a special name like "Enter" or "Escape". */
  key: string;
  run: () => void;
  /** Optional gate: the listener is unchanged, the shortcut just does nothing. */
  when?: boolean;
};

/**
 * Web keyboard support, matching the Notion/Ramp expectation that a browser app
 * is operable without a mouse. No-ops on native, where gestures rule.
 *
 * Shortcuts are read from a ref, so the listener is installed once and never
 * re-registers on every render. Text inputs are skipped, so typing a summary
 * can never trigger "1 = answer A".
 */
export function useKeyboard(shortcuts: Shortcut[]) {
  const latest = useRef(shortcuts);
  latest.current = shortcuts;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      for (const shortcut of latest.current) {
        if (shortcut.when === false) continue;
        if (event.key.toLowerCase() !== shortcut.key.toLowerCase()) continue;
        event.preventDefault();
        shortcut.run();
        return;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}

export function isWeb(): boolean {
  return Platform.OS === 'web';
}
