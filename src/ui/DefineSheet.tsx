import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { defineWord, type Definition } from '../domain/define';
import { Body, Button, Pill } from './components';
import { colors, radius, space, typeStyle } from './tokens';

/**
 * Definition popover. States: loading → found | unknown, all inside a sheet so
 * the reading position never moves (a navigation would lose the learner's
 * place — the exact bug the session machine exists to prevent).
 */
export function DefineSheet({ word, onClose }: { word: string | null; onClose: () => void }) {
  const [definition, setDefinition] = useState<Definition | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!word) return;
    let active = true;
    setLoading(true);
    setDefinition(null);
    defineWord(word).then((result) => {
      if (!active) return;
      setDefinition(result);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [word]);

  return (
    <Modal visible={word !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close definition">
        <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.word}>{word}</Text>
            <Button label="close" variant="quiet" compact onPress={onClose} />
          </View>

          {loading ? (
            <View style={{ paddingVertical: space.lg, flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
              <ActivityIndicator color={colors.accent} />
              <Body size={13} tone="faint">looking it up…</Body>
            </View>
          ) : definition ? (
            <View style={{ gap: space.sm, marginTop: space.sm }}>
              {definition.phonetic ? (
                <Text style={styles.phonetic}>{definition.phonetic}</Text>
              ) : null}
              {definition.meanings.map((meaning, index) => (
                <View key={`${meaning.partOfSpeech}-${index}`} style={{ flexDirection: 'row', gap: space.sm }}>
                  <Pill label={meaning.partOfSpeech} tone="accent" />
                  <Body size={14} style={{ flex: 1 }}>{meaning.definition}</Body>
                </View>
              ))}
            </View>
          ) : (
            <View style={{ marginTop: space.sm, gap: space.sm }}>
              <Body size={14}>
                no dictionary entry — usually a proper noun or an archaic form. use the sentence around
                it to infer the meaning, then say your guess out loud.
              </Body>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.32)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: space.lg,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: colors.canvas,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: space.lg,
    gap: space.sm,
  },
  word: { ...typeStyle('heading'), color: colors.text },
  phonetic: { ...typeStyle('label', 'mono'), color: colors.textMuted },
});
