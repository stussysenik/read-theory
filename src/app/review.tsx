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
  Stat,
  Kbd,
} from '../ui/components';
import { colors, radius, space, type, typeStyle } from '../ui/tokens';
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
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <View>
          <Eyebrow>review</Eyebrow>
          <Heading style={{ marginTop: 6 }}>what you almost forgot</Heading>
        </View>
        <Button label="done" variant="quiet" compact onPress={() => router.replace('/')} />
      </View>
      {total > 0 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 32 }}>
          <Stat value={String(total).padStart(2, '0')} label="cards in this queue" />
          <Stat value={String('graded' in review.state ? review.state.graded : 0).padStart(2, '0')} label="graded so far" style={{ alignItems: 'flex-end' }} />
        </View>
      ) : null}

      {review.state.status === 'loading' ? (
        <Body style={{ marginTop: space.xl }}>loading your queue…</Body>
      ) : null}

      {review.state.status === 'empty' ? (
        <View style={{ marginTop: space.xl }}>
          <EmptyState
            title="nothing due right now"
            body="Cards come back on a spaced schedule (1 day, 6 days, then widening). Finish a segment and its recall cards will land here."
            action={<Button label="back to library" onPress={() => router.replace('/')} />}
          />
        </View>
      ) : null}

      {card ? (
        <View style={{ marginTop: space.xl }}>
          <View style={{ marginBottom: space.md }}>
            <ProgressBar value={position / Math.max(1, total)} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              <Body size={12} tone="faint">card {position} of {total}</Body>
              <Body size={12} tone="faint">
                ease {card.ease.toFixed(2)} · {card.reps} reps{card.lapses > 0 ? ` · ${card.lapses} lapses` : ''}
              </Body>
            </View>
          </View>

          <UICard>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pill label={card.kind === 'vocab' ? 'Vocabulary' : 'Recall'} tone="neutral" />
            </View>
            <Heading level={2} style={{ marginTop: space.md }}>{card.prompt}</Heading>

            {card.context && !revealed ? (
              <Text style={styles.context}>“{card.context}”</Text>
            ) : null}

            {revealed ? (
              <View style={{ marginTop: space.lg }}>
                <View style={{ height: 1, backgroundColor: colors.border, marginBottom: space.md }} />
                <Eyebrow>Answer</Eyebrow>
                <Body tone="ink" size={16} style={{ marginTop: 6 }}>{card.answer}</Body>
                {card.context ? <Text style={styles.context}>“{card.context}”</Text> : null}
                {nextDue ? (
                  <Body size={12} tone="faint" style={{ marginTop: space.sm }}>
                    last grade scheduled this card {nextDue}.
                  </Body>
                ) : null}
              </View>
            ) : null}
          </UICard>

          {revealed ? (
            <View style={{ marginTop: space.lg }}>
              <Body size={12} tone="faint" style={{ marginBottom: space.sm }}>
                how well did you recall it? the schedule is only as good as the grade.
              </Body>
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {GRADE_OPTIONS.map((option) => (
                  <Pressable
                    key={option.grade}
                    onPress={() => grade(option.grade)}
                    style={styles.gradeButton}
                  >
                    <Text style={styles.gradeLabel}>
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
              <Button label="show answer" onPress={() => review.send({ type: 'REVEAL' })} />
              <Kbd>Space</Kbd>
            </View>
          )}
        </View>
      ) : null}

      {review.state.status === 'finished' ? (
        <View style={{ marginTop: space.xl }}>
          <UICard tone="accent">
            <Eyebrow>session complete</Eyebrow>
            <Heading level={2} style={{ marginTop: 6 }}>{review.state.graded} cards reviewed</Heading>
            <Body style={{ marginTop: space.sm }}>
              Cards graded “Again” are back tomorrow. The rest move out to 6 days and beyond.
            </Body>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
              <Button label="reload queue" variant="secondary" onPress={() => review.send({ type: 'RELOAD' })} />
              <Button label="back to library" onPress={() => router.replace('/')} />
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
    ...typeStyle('body'),
    color: colors.textMuted,
    marginTop: space.md,
  },
  gradeButton: {
    flex: 1,
    minWidth: 100,
    minHeight: 64,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: 'transparent',
    borderRadius: radius.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradeLabel: { ...typeStyle('label'), color: colors.text },
  gradeHint: { ...typeStyle('micro'), color: colors.textMuted, marginTop: 2 },
});
