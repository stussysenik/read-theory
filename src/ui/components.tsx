import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import {
  LAYOUT,
  RADII,
  colors,
  spacing,
  typeStyle,
} from './tokens';

/**
 * A small primitive set, not a design system.
 *
 * The system forbids cards: separation is space and one hairline. Everything
 * here exists because at least two screens needed it; anything used once lives
 * in its screen.
 */

export function Screen({
  children,
  maxWidth = LAYOUT.content,
  padded = true,
}: {
  children: ReactNode;
  maxWidth?: number;
  padded?: boolean;
}) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{
        paddingHorizontal: padded ? LAYOUT.gutter : 0,
        paddingVertical: LAYOUT.gutter,
        alignItems: 'center',
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth: Math.min(maxWidth, LAYOUT.content) }}>{children}</View>
    </ScrollView>
  );
}

/** Hairline-separated section. Replaces the old card everywhere. */
export function Card({
  children,
  style,
  tone = 'surface',
}: {
  children: ReactNode;
  style?: ViewStyle;
  tone?: 'surface' | 'sunken' | 'accent';
}) {
  const toneStyle =
    tone === 'accent'
      ? { borderLeftWidth: 2, borderLeftColor: colors.text, paddingLeft: spacing(3) }
      : tone === 'sunken'
        ? { backgroundColor: colors.surface, padding: spacing(4), borderTopWidth: 0 }
        : null;
  return <View style={[styles.section, toneStyle, style]}>{children}</View>;
}

/** One 60pt row; the shelf and the vocabulary list are rows, not cards. */
export function Row({
  children,
  style,
  last = false,
}: {
  children: ReactNode;
  style?: ViewStyle;
  last?: boolean;
}) {
  return <View style={[styles.row, last ? styles.rowLast : null, style]}>{children}</View>;
}

const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost', 'danger', 'solid', 'outline', 'quiet'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  hint,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  hint?: string;
  compact?: boolean;
}) {
  const palette = {
    primary: { bg: colors.inverse, border: colors.inverse, text: colors.onInverse },
    solid: { bg: colors.inverse, border: colors.inverse, text: colors.onInverse },
    secondary: { bg: 'transparent', border: colors.borderStrong, text: colors.text },
    outline: { bg: 'transparent', border: colors.borderStrong, text: colors.text },
    ghost: { bg: 'transparent', border: 'transparent', text: colors.textMuted },
    quiet: { bg: 'transparent', border: 'transparent', text: colors.textMuted },
    danger: { bg: 'transparent', border: colors.borderStrong, text: colors.text },
  }[variant];

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={hint ? `${label} — ${hint}` : label}
      style={({ pressed }: { pressed: boolean }) => [
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
        },
      ]}
    >
      <Text style={[typeStyle('label'), { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

/** Quiet outlined tag. Correctness is ink and type, never green or red. */
export function Pill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'accent' | 'gold' | 'danger';
}) {
  const inverse = tone === 'accent';
  return (
    <View
      style={{
        height: 20,
        paddingHorizontal: spacing(1),
        justifyContent: 'center',
        borderRadius: RADII.xs,
        borderWidth: 1,
        borderColor: inverse ? colors.inverse : colors.borderStrong,
        backgroundColor: inverse ? colors.inverse : 'transparent',
      }}
    >
      <Text
        style={[
          typeStyle('micro'),
          { color: inverse ? colors.onInverse : colors.textMuted, textTransform: 'lowercase' },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export function ProgressBar({ value, tone = 'accent' }: { value: number; tone?: 'accent' | 'gold' }) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ now: Math.round(clamped * 100), min: 0, max: 100 }}
    >
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: colors.text }]} />
    </View>
  );
}

export function Kbd({ children }: { children: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <View style={styles.kbd}>
      <Text style={[typeStyle('micro', 'mono'), { color: colors.textMuted }]}>{children}</Text>
    </View>
  );
}

export function Heading({
  children,
  level = 1,
  style,
}: {
  children: ReactNode;
  level?: 1 | 2 | 3;
  style?: object;
}) {
  const variant = level === 1 ? 'statement' : level === 2 ? 'heading' : 'title';
  return (
    <Text
      accessibilityRole="header"
      style={[typeStyle(variant), { color: colors.text }, style]}
    >
      {children}
    </Text>
  );
}

/** The signature composition: a 56pt tabular numeral and a quiet label. */
export function Stat({
  value,
  label,
  style,
}: {
  value: string;
  label: string;
  style?: object;
}) {
  return (
    <View style={style}>
      <Text style={[typeStyle('numeral'), { color: colors.text, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      <Text style={[typeStyle('micro'), { color: colors.textMuted, marginTop: spacing(1) }]}>{label}</Text>
    </View>
  );
}

export function Body({
  children,
  tone = 'soft',
  size,
  style,
}: {
  children: ReactNode;
  tone?: 'ink' | 'soft' | 'faint';
  size?: number;
  style?: object;
}) {
  const color = tone === 'ink' ? colors.text : colors.textMuted;
  const base = typeStyle('body');
  return (
    <Text
      style={[
        base,
        {
          color,
          ...(size != null ? { fontSize: size, lineHeight: size + 6 } : null),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <Text style={[typeStyle('micro'), { color: colors.textMuted, textTransform: 'lowercase' }]}>
      {children}
    </Text>
  );
}

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[{ height: LAYOUT.hairline, backgroundColor: colors.border }, style]} />;
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ paddingVertical: spacing(8) }}>
      <Text style={[typeStyle('statement'), { color: colors.text }]}>{title}</Text>
      <Text
        style={[
          typeStyle('body'),
          { color: colors.textMuted, maxWidth: LAYOUT.content - 80, marginTop: spacing(2) },
        ]}
      >
        {body}
      </Text>
      {action ? <View style={{ marginTop: spacing(6) }}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: LAYOUT.hairline,
    borderTopColor: colors.border,
    paddingVertical: spacing(4),
  },
  row: {
    minHeight: LAYOUT.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(3),
    borderTopWidth: LAYOUT.hairline,
    borderTopColor: colors.border,
    paddingVertical: spacing(2),
  },
  rowLast: { borderBottomWidth: LAYOUT.hairline, borderBottomColor: colors.border },
  button: {
    minHeight: LAYOUT.control,
    paddingHorizontal: spacing(4),
    borderWidth: 1,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: { minHeight: 34, paddingHorizontal: spacing(3) },
  track: { height: 2, backgroundColor: colors.border, width: '100%' },
  fill: { height: 2 },
  kbd: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: RADII.xs,
    paddingHorizontal: spacing(1),
    paddingVertical: 1,
  },
});
