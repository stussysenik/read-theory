import { StyleSheet, Text } from 'react-native';

import { colors, type } from './tokens';

/**
 * Reading typography plus tap-to-define.
 *
 * Words are rendered as nested Text so a tap can look one up without changing
 * the paragraph's shape or reflowing the page — the reason this is a component
 * and not a per-word View grid. Short words and punctuation stay inert so the
 * paragraph does not turn into a minefield of tappable specks.
 */
export function ReadableParagraph({
  text,
  onWord,
  size = 19,
}: {
  text: string;
  onWord: (word: string) => void;
  size?: number;
}) {
  const tokens = text.split(/(\s+)/);

  return (
    <Text
      selectable
      style={{
        fontFamily: type.serif,
        fontSize: size,
        lineHeight: size * 1.62,
        color: colors.ink,
        marginBottom: 16,
      }}
    >
      {tokens.map((token, index) => {
        const cleaned = token.replace(/[^A-Za-z’'-]/g, '');
        if (cleaned.length < 4) return token;
        return (
          <Text
            key={`${cleaned}-${index}`}
            onPress={() => onWord(cleaned)}
            style={styles.word}
            accessibilityRole="button"
            accessibilityLabel={`Define ${cleaned}`}
          >
            {token}
          </Text>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  word: {
    // Web-only affordance; native users tap and the sheet appears.
    ...({ cursor: 'pointer' } as object),
  },
});
