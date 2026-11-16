import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Card } from '../data/types';
import { reviewMachine } from '../domain/machines/review';
import { DAY_MS, GRADE_OPTIONS, describeInterval, newCard, schedule, type Grade } from '../domain/srs';
import { useStore } from '../state/StoreProvider';
import { useMachine } from '../state/useMachine';
import {
  Body,
  Button,
  Card as UICard,
  EmptyState,
  Eyebrow,
  Heading,
  Pill,
  ProgressBar,
  Screen,
  Kbd,
} from '../ui/components';
import { colors, radius, space, type } from '../ui/tokens';
import { useKeyboard } from '../ui/useKeyboard';

/**
 * Spaced repetition.
 *
 * The review machine owns prompt → reveal → grade → next, so the "grade twice"
 * and "grade after the end" bugs are structurally impossible. The schedule is
 * SM-2 and stays in the domain layer where it is tested.
 */
export default function ReviewScreen() {
  const { store, userId, ready } = useStore();
  const review = useMachine(reviewMachine);
  const [nextDue, setNextDue] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    store.dueCards(userId, Date.now(), 20).then((cards) => {
      if (!active) return;
      review.send({ type: 'LOADED', queue: cards });
    });
    return () => {
      active = false;
    };
  }, [ready, store, userId]);

  const grade = useCallback(
    (value: Grade) => {
      if (review.state.status !== 'revealed') return;
      const card = review.state.queue[review.state.index];
      if (!card) return;

      const now = Date.now();
      const scheduled = schedule(
        {
          ease: card.ease,
          intervalDays: card.intervalDays,
          reps: card.reps,
          lapses: card.lapses,
          dueAt: card.dueAt,
        },
        value,
        now,
      );

      const next: Card = {
        ...card,
        userId,
        ease: scheduled.ease,
        intervalDays: scheduled.intervalDays,
        reps: scheduled.reps,
        lapses: scheduled.lapses,
        dueAt: scheduled.dueAt,
        updatedAt: now,
      };
      void store.saveCard(next);
      void store.recordAttempt({
        userId,
        segmentId: card.segmentId,
        kind: 'cloze',
        score: value >= 3 ? 1 : 0,
        total: 1,
        detail: card.id,
        at: now,
      });
      setNextDue(describeInterval(scheduled, now));
      review.send({ type: 'GRADE', grade: value });
    },
    [review, store, userId],
  );

  const card = review.state.status === 'prompting' || review.state.status === 'revealed'
    ? review.state.queue[review.state.index]
    : null;
  const revealed = review.state.status === 'revealed';

  useKeyboard([
    { key: 'Escape', run: () => router.replace('/') },
    { key: ' ', run: () => review.send({ type: 'REVEAL' }), when: review.state.status === 'prompting' },
    { key: '1', run: () => grade(0), when: revealed },
    { key: '2', run: () => grade(3), when: revealed },
    { key: '3', run: () => grade(4), when: revealed },
    { key: '4', run: () => grade(5), when: revealed },
  ]);

  const total = review.state.status === 'prompting' || review.state.status === 'revealed' ? review.state.queue.length : 0;
  const position = review.state.status === 'prompting' || review.state.status === 'revealed' ? review.state.index + 1 : 0;

  return (
    <Screen maxWidth={720}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <Eyebrow>Review</Eyebrow>
          <Heading>What you almost forgot</Heading>
        </View>
        <Button label="Done" variant="ghost" onPress={() => router.replace('/')} />
      </View>

      {review.state.status === 'loading' ? (
        <Body style={{ marginTop: space.xl }}>Loading your queue…</Body>
      ) : null}

      {review.state.status === 'empty' ? (
        <View style={{ marginTop: space.xl }}>
          <EmptyState
            title="Nothing due right now"
            body="Cards come back on a spaced schedule (1 day, 6 days, then widening). Finish a segment and its recall cards will land here."
            action={<Button label="Back to library" onPress={() => router.replace('/')} />}
          />
        </View>
      ) : null}

      {card ? (
        <View style={{ marginTop: space.xl }}>
          <View style={{ marginBottom: space.md }}>
            <ProgressBar value={position / Math.max(1, total)} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              <Body size={12} tone="faint">Card {position} of {total}</Body>
              <Body size={12} tone="faint">
                ease {card.ease.toFixed(2)} · {card.reps} reps{card.lapses > 0 ? ` · ${card.lapses} lapses` : ''}
              </Body>
            </View>
          </View>

          <UICard>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pill label={card.kind === 'vocab' ? 'Vocabulary' : 'Recall'} tone={card.kind === 'vocab' ? 'accent' : 'neutral'} />
            </View>
            <Heading level={2} style={{ marginTop: space.md }}>{card.prompt}</Heading>

            {card.context && !revealed ? (
              <Text style={styles.context}>“{card.context}”</Text>
            ) : null}

            {revealed ? (
              <View style={{ marginTop: space.lg }}>
                <View style={{ height: 1, backgroundColor: colors.line, marginBottom: space.md }} />
                <Eyebrow>Answer</Eyebrow>
                <Body tone="ink" size={16} style={{ marginTop: 6 }}>{card.answer}</Body>
                {card.context ? <Text style={styles.context}>“{card.context}”</Text> : null}
                {nextDue ? (
                  <Body size={12} tone="faint" style={{ marginTop: space.sm }}>
                    Last grade scheduled this card {nextDue}.
                  </Body>
                ) : null}
              </View>
            ) : null}
          </UICard>

          {revealed ? (
            <View style={{ marginTop: space.lg }}>
              <Body size={12} tone="faint" style={{ marginBottom: space.sm }}>
                How well did you recall it? Be honest — the schedule is only as good as the grade.
              </Body>
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {GRADE_OPTIONS.map((option) => (
                  <Pressable
                    key={option.grade}
                    onPress={() => grade(option.grade)}
                    style={[
                      styles.gradeButton,
                      option.grade < 3 ? { borderColor: '#E8C7BE', backgroundColor: colors.dangerSoft } : null,
                    ]}
                  >
                    <Text style={[styles.gradeLabel, option.grade < 3 ? { color: colors.danger } : null]}>
                      {option.label}
                    </Text>
                    <Text style={styles.gradeHint}>{option.hint}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.md, alignItems: 'center' }}>
                <Kbd>1</Kbd>
                <Kbd>2</Kbd>
                <Kbd>3</Kbd>
                <Kbd>4</Kbd>
                <Body size={11} tone="faint">grade</Body>
              </View>
            </View>
          ) : (
            <View style={{ marginTop: space.lg, flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
              <Button label="Show answer" onPress={() => review.send({ type: 'REVEAL' })} />
              <Kbd>Space</Kbd>
            </View>
          )}
        </View>
      ) : null}

      {review.state.status === 'finished' ? (
        <View style={{ marginTop: space.xl }}>
          <UICard tone="accent">
            <Eyebrow>Session complete</Eyebrow>
            <Heading level={2} style={{ marginTop: 6 }}>{review.state.graded} cards reviewed</Heading>
            <Body style={{ marginTop: space.sm }}>
              Cards graded “Again” are back tomorrow. The rest move out to 6 days and beyond.
            </Body>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
              <Button label="Reload queue" variant="secondary" onPress={() => review.send({ type: 'RELOAD' })} />
              <Button label="Back to library" onPress={() => router.replace('/')} />
            </View>
          </UICard>
        </View>
      ) : null}

      <Body size={11} tone="faint" style={{ marginTop: space.xxl }}>
        Scheduling: SM-2. Again resets the interval to {Math.round(DAY_MS / DAY_MS)} day and counts a lapse.
        New cards start at ease 2.5.
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  context: {
    fontFamily: type.serif,
    fontStyle: 'italic',
    fontSize: 14,
    color: colors.inkSoft,
    lineHeight: 22,
    marginTop: space.md,
  },
  gradeButton: {
    flex: 1,
    minWidth: 110,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: space.md,
    alignItems: 'center',
  },
  gradeLabel: { fontFamily: type.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  gradeHint: { fontFamily: type.sans, fontSize: 11, color: colors.inkFaint, marginTop: 2 },
});
