import { Platform } from 'react-native';

/**
 * Design tokens instead of a styling library.
 *
 * The constraint was a Notion/Ramp-like reading surface that has to look native
 * on iOS, Android and the web without a Tailwind build step. Twelve tokens and
 * one serif/sans pairing get there, and every screen renders from this file.
 */
export const colors = {
  bg: '#F7F6F3',
  surface: '#FFFFFF',
  surfaceSunken: '#EFEDE7',
  ink: '#16150F',
  inkSoft: '#57544A',
  inkFaint: '#8B877A',
  line: '#E3DFD4',
  accent: '#2E5B4E',
  accentInk: '#1D3A31',
  accentSoft: '#E6EFE9',
  danger: '#A6412C',
  dangerSoft: '#F6E7E2',
  gold: '#B98B23',
  goldSoft: '#F6EDD6',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 36,
} as const;

export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

export const type = {
  serif: Platform.select({ web: 'Georgia, "Iowan Old Style", serif', ios: 'Georgia', default: 'serif' }),
  sans: Platform.select({
    web: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    ios: 'System',
    default: 'sans-serif',
  }),
  mono: Platform.select({ web: 'ui-monospace, "SF Mono", Menlo, monospace', ios: 'Menlo', default: 'monospace' }),
} as const;

/** Maximum line length for reading. 68ch is the comfortable range; 38em ≈ 65ch at 20px. */
export const MEASURE = 38;

export const shadow = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(20, 19, 15, 0.06)' },
  default: {
    shadowColor: '#16150F',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
}) as object;
