import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { MEASURE, colors, radius, shadow, space, type } from './tokens';

/**
 * A small component set, not a design system.
 *
 * Everything here exists because at least two screens needed it. Anything used
 * once lives in its screen, which keeps this file readable for the next agent.
 */

export function Screen({
  children,
  maxWidth = MEASURE * 20,
  padded = true,
}: {
  children: ReactNode;
  maxWidth?: number;
  padded?: boolean;
}) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        paddingHorizontal: padded ? space.lg : 0,
        paddingVertical: space.lg,
        alignItems: 'center',
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth }}>{children}</View>
    </ScrollView>
  );
}

export function Card({
  children,
  style,
  tone = 'surface',
}: {
  children: ReactNode;
  style?: ViewStyle;
  tone?: 'surface' | 'sunken' | 'accent';
}) {
  const background =
    tone === 'accent' ? colors.accentSoft : tone === 'sunken' ? colors.surfaceSunken : colors.surface;
  return (
    <View style={[styles.card, { backgroundColor: background }, style]}>{children}</View>
  );
}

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
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  hint?: string;
  compact?: boolean;
}) {
  const palette = {
    primary: { bg: colors.accent, border: colors.accent, text: '#FFFFFF' },
    secondary: { bg: colors.surface, border: colors.line, text: colors.ink },
    ghost: { bg: 'transparent', border: 'transparent', text: colors.inkSoft },
    danger: { bg: colors.dangerSoft, border: 'transparent', text: colors.danger },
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
          opacity: disabled ? 0.4 : 1,
          transform: [{ translateY: pressed ? 1 : 0 }],
          ...(Platform.OS === 'web' && pressed && !disabled ? { opacity: 0.85 } : null),
        },
      ]}
    >
      <Text style={[styles.buttonLabel, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'accent' | 'gold' | 'danger';
}) {
  const palette = {
    neutral: { bg: colors.surfaceSunken, text: colors.inkSoft },
    accent: { bg: colors.accentSoft, text: colors.accentInk },
    gold: { bg: colors.goldSoft, text: '#7A5A0F' },
    danger: { bg: colors.dangerSoft, text: colors.danger },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text style={[styles.pillLabel, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, tone = 'accent' }: { value: number; tone?: 'accent' | 'gold' }) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ now: Math.round(clamped * 100), min: 0, max: 100 }}>
      <View
        style={[
          styles.fill,
          { width: `${clamped * 100}%`, backgroundColor: tone === 'gold' ? colors.gold : colors.accent },
        ]}
      />
    </View>
  );
}

export function Kbd({ children }: { children: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <View style={styles.kbd}>
      <Text style={styles.kbdLabel}>{children}</Text>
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
  const size = level === 1 ? 30 : level === 2 ? 21 : 17;
  return (
    <Text
      accessibilityRole="header"
      style={[
        { fontFamily: type.serif, fontSize: size, color: colors.ink, letterSpacing: -0.3, lineHeight: size * 1.25 },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Body({
  children,
  tone = 'soft',
  size = 15,
  style,
}: {
  children: ReactNode;
  tone?: 'ink' | 'soft' | 'faint';
  size?: number;
  style?: object;
}) {
  const color = tone === 'ink' ? colors.ink : tone === 'faint' ? colors.inkFaint : colors.inkSoft;
  return <Text style={[{ fontFamily: type.sans, fontSize: size, color, lineHeight: size * 1.55 }, style]}>{children}</Text>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.eyebrow}>{children}</Text>
  );
}

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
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
    <Card tone="sunken" style={{ alignItems: 'center', paddingVertical: space.xxl }}>
      <Text style={{ fontFamily: type.serif, fontSize: 20, color: colors.ink, marginBottom: space.sm }}>{title}</Text>
      <Text
        style={{
          fontFamily: type.sans,
          fontSize: 14,
          color: colors.inkSoft,
          textAlign: 'center',
          maxWidth: 320,
          lineHeight: 22,
          marginBottom: space.lg,
        }}
      >
        {body}
      </Text>
      {action}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.lg,
    ...shadow,
  },
  button: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  buttonCompact: { paddingVertical: 6, paddingHorizontal: space.md, minHeight: 34 },
  buttonLabel: { fontFamily: type.sans, fontSize: 14, fontWeight: '600', letterSpacing: 0.1 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  pillLabel: { fontFamily: type.sans, fontSize: 11, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
  track: { height: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden', width: '100%' },
  fill: { height: '100%', borderRadius: radius.pill },
  kbd: {
    borderWidth: 1,
    borderColor: colors.line,
    borderBottomWidth: 2,
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: colors.surface,
  },
  kbdLabel: { fontFamily: type.mono, fontSize: 11, color: colors.inkSoft },
  eyebrow: {
    fontFamily: type.sans,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: colors.inkFaint,
  },
});
