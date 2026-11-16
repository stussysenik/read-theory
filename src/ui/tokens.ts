import { Appearance, Platform, type TextStyle } from 'react-native';

/**
 * Tokens are the only place numbers live. This is the constrained-todo system:
 * a primitive, not a theme pack — ink on paper, hairlines instead of cards,
 * scale instead of colour. Scales are copied from stussysenik/constrained-todo
 * (docs/design-system.md, packages/design/src/tokens.ts, read 2026-11-16).
 */

export const SPACING = [0, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;
export type SpaceStep = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export function spacing(step: SpaceStep): number {
  return SPACING[step] ?? 0;
}

export const RADII = { none: 0, xs: 2, sm: 4, md: 8, lg: 12, full: 999 } as const;
export type RadiusKey = keyof typeof RADII;

export interface TypeToken {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly letterSpacing: number;
  readonly weight: '300' | '400' | '500' | '600';
}

export const TYPE = {
  micro: { fontSize: 11, lineHeight: 14, letterSpacing: 0.7, weight: '500' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0.2, weight: '400' },
  label: { fontSize: 13, lineHeight: 18, letterSpacing: 0.1, weight: '500' },
  body: { fontSize: 15, lineHeight: 21, letterSpacing: 0, weight: '400' },
  title: { fontSize: 17, lineHeight: 24, letterSpacing: -0.2, weight: '500' },
  heading: { fontSize: 22, lineHeight: 28, letterSpacing: -0.4, weight: '500' },
  statement: { fontSize: 26, lineHeight: 32, letterSpacing: -0.6, weight: '400' },
  numeral: { fontSize: 56, lineHeight: 60, letterSpacing: -2.8, weight: '500' },
} as const satisfies Record<string, TypeToken>;

export type TypeVariant = keyof typeof TYPE;

const font = Platform.select({
  ios: 'Helvetica Neue',
  web: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  default: 'sans-serif',
}) as string;

const mono = Platform.select({
  web: 'ui-monospace, "SF Mono", Menlo, monospace',
  ios: 'Menlo',
  default: 'monospace',
}) as string;

export function typeStyle(variant: TypeVariant, family: 'sans' | 'mono' = 'sans'): TextStyle {
  const token = TYPE[variant];
  return {
    fontFamily: family === 'mono' ? mono : font,
    fontSize: token.fontSize,
    lineHeight: token.lineHeight,
    letterSpacing: token.letterSpacing,
    fontWeight: token.weight,
  };
}

export const LAYOUT = {
  content: 560,
  gutter: 24,
  header: 52,
  control: 44,
  row: 60,
  hairline: 1,
  focusWidth: 2,
} as const;

/** Twelve neutrals per appearance; dark is anchored on true black. */
export const NEUTRALS = {
  light: ['#fcfcfc', '#f8f8f8', '#f1f1f1', '#e9e9e9', '#e1e1e1', '#d9d9d9',
    '#cecece', '#bbbbbb', '#8d8d8d', '#838383', '#646464', '#1c1c1c'],
  dark: ['#000000', '#0a0a0a', '#111111', '#171717', '#1f1f1f', '#272727',
    '#363636', '#4d4d4d', '#6a6a6a', '#8f8f8f', '#b4b4b4', '#f2f2f2'],
} as const;

export type AppearanceName = 'light' | 'dark';
export type NeutralStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export function neutral(step: NeutralStep, appearance: AppearanceName = 'light'): string {
  return NEUTRALS[appearance][step - 1] ?? NEUTRALS[appearance][0];
}

export interface Theme {
  canvas: string;
  surface: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  border: string;
  borderStrong: string;
  inverse: string;
  onInverse: string;
  accent: string;
  onAccent: string;
  critical: string;
}

/** One accent is the entire re-skin surface; everything else is structural. */
export function createTheme(appearance: AppearanceName = 'light', accent?: string, onAccent?: string): Theme {
  const n = (step: NeutralStep) => neutral(step, appearance);
  return {
    canvas: n(1),
    surface: n(2),
    text: n(12),
    textMuted: n(9),
    textSubtle: n(8),
    border: n(4),
    borderStrong: n(8),
    inverse: n(12),
    onInverse: n(1),
    accent: accent ?? n(12),
    onAccent: onAccent ?? n(1),
    critical: n(12),
  };
}

/**
 * The app reads the system appearance once at launch. Screens get semantic
 * roles only; a live in-app switch is a separate feature, not a token concern.
 */
export const appearance: AppearanceName = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
export const theme = createTheme(appearance);

/** Old semantic names, kept while screens migrate; every alias is monochrome. */
export const colors = {
  ...theme,
  bg: theme.canvas,
  surfaceSunken: theme.surface,
  ink: theme.text,
  inkSoft: theme.textMuted,
  inkFaint: theme.textMuted,
  line: theme.border,
  accentInk: theme.text,
  accentSoft: theme.surface,
  danger: theme.text,
  dangerSoft: theme.surface,
  gold: theme.text,
  goldSoft: theme.surface,
};

/** Compatible names for the screens that still import the old token API. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 48 } as const;
export const radius = { sm: RADII.sm, md: RADII.md, lg: RADII.lg, pill: RADII.full } as const;
export const type = {
  serif: font,
  sans: font,
  mono,
} as const;
