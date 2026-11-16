import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import type { Book, Card, Progress, Segment } from '../../data/types';
import type { SessionStage } from '../../domain/machines/session';
import { gradeSummary } from '../../domain/grading';
import { buildHeuristicPayload, TIER_HINTS, TIER_LABELS } from '../../domain/learning';
import { resumeSession, sessionMachine, sessionProgress, startSession } from '../../domain/machines/session';
import { quizMachine, quizProgress, startQuiz } from '../../domain/machines/quiz';
import { gradingMachine, canSubmit, startDraft, MAX_SUMMARY_WORDS, MIN_SUMMARY_WORDS } from '../../domain/machines/grading';
import { DAY_MS, newCard } from '../../domain/srs';
import { useStore } from '../../state/StoreProvider';
import { useMachine } from '../../state/useMachine';
import { DefineSheet } from '../../ui/DefineSheet';
import { ReadableParagraph } from '../../ui/ReadableParagraph';
import {
  Body,
  Button,
  Card as UICard,
  Divider,
  Eyebrow,
  Heading,
  Kbd,
  Pill,
  ProgressBar,
} from '../../ui/components';
import { colors, LAYOUT, RADII, spacing, typeStyle } from '../../ui/tokens';
import { useKeyboard } from '../../ui/useKeyboard';

/**
 * The reader.
 *
 * The session machine decides which stage renders; each stage has exactly one
 * primary action. Everything the stage needs comes from the segment payload, so
 * there is no conditional soup about what "should" be on screen.
 */
export default function ReaderScreen() {
  const params = useLocalSearchParams<{ bookId: string; segment?: string }>();
  const bookId = params.bookId;
  const { store, userId } = useStore();
  const { width } = useWindowDimensions();

  const [book, setBook] = useState<Book | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [defWord, setDefWord] = useState<string | null>(null);
  const [revealedCloze, setRevealedCloze] = useState<number | null>(null);
  const [prediction, setPrediction] = useState('');

  const session = useMachine(sessionMachine, startSession(0));
  const quiz = useMachine(quizMachine, startQuiz([]));
  const grading = useMachine(gradingMachine);
  const recorded = useRef<string | null>(null);

  const segment = segments[index] ?? null;
  const payload = useMemo(() => {
    if (!segment) return null;
    return (
      segment.payload ??
      buildHeuristicPayload({
        content: segment.content,
        chapterTitle: segment.chapterTitle,
        segmentIndex: segment.sequenceIndex,
      })
    );
  }, [segment]);

  /** Open a segment at the stage the learner left it in. */
  const openSegment = useCallback(
    async (nextIndex: number) => {
      const target = segments[Math.max(0, Math.min(nextIndex, segments.length - 1))];
      if (!target) return;
      setIndex(target.sequenceIndex);
      setRevealedCloze(null);
      setPrediction('');
      const saved = await store.getProgress(userId, target.id);
      session.setState(resumeSession((saved?.stage ?? 'primer') as SessionStage, target.sequenceIndex));
      const nextPayload =
        target.payload ??
        buildHeuristicPayload({
          content: target.content,
          chapterTitle: target.chapterTitle,
          segmentIndex: target.sequenceIndex,
        });
      quiz.setState(startQuiz(nextPayload.quiz));
      grading.setState(startDraft());
    },
    [grading, quiz, segment, segments, session, store, userId],
  );

  // Load the book once.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [nextBook, nextSegments] = await Promise.all([
          store.getBook(bookId),
          store.listSegments(bookId),
        ]);
        if (!active) return;
        if (!nextBook || nextSegments.length === 0) {
          setError('This book has no segments. Try importing it again.');
          setLoading(false);
          return;
        }
        setBook(nextBook);
        setSegments(nextSegments);
        setLoading(false);

        const requested = params.segment ? Number(params.segment) : 0;
        const startIndex = Number.isFinite(requested)
          ? Math.max(0, Math.min(requested, nextSegments.length - 1))
          : 0;
        const target = nextSegments[startIndex];
        const saved = await store.getProgress(userId, target.id);
        if (!active) return;
        setIndex(startIndex);
        session.setState(resumeSession((saved?.stage ?? 'primer') as SessionStage, startIndex));
        quiz.setState(
          startQuiz(
            target.payload?.quiz ??
              buildHeuristicPayload({
                content: target.content,
                chapterTitle: target.chapterTitle,
                segmentIndex: target.sequenceIndex,
              }).quiz,
          ),
        );
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not open this book');
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
    // Intentionally keyed on the book only: segment changes go through openSegment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  // Persist the stage on every transition. This is what makes resume honest.
  useEffect(() => {
    if (!segment) return;
    const state = session.state;
    const quizScore = 'quizScore' in state ? state.quizScore : null;
    const quizTotal = 'quizTotal' in state ? state.quizTotal : null;
    const progress: Progress = {
      id: `${userId}:${segment.id}`,
      userId,
      bookId: segment.bookId,
      segmentId: segment.id,
      stage: state.status,
      completed: state.status === 'complete',
      quizScore,
      quizTotal,
      summaryText: grading.state.status === 'graded' ? grading.state.text : null,
      lastOpenedAt: Date.now(),
      updatedAt: Date.now(),
    };
    void store.saveProgress(progress);
  }, [session.state, segment, grading.state, store, userId]);

  // Quiz finished → advance the session.
  useEffect(() => {
    if (session.state.status !== 'quiz') return;
    if (quiz.state.status !== 'finished') return;
    session.send({
      type: 'QUIZ_FINISHED',
      score: quiz.state.score,
      total: quiz.state.items.length,
    });
  }, [quiz.state, session]);

  // Summary submitted → grade with the rubric (offline, deterministic).
  useEffect(() => {
    if (grading.state.status !== 'submitting' || !payload || !segment) return;
    const result = gradeSummary({
      summary: grading.state.text,
      segment: segment.content,
      thesis: payload.summary.thesis,
      rubric: payload.summary.rubric,
    });
    grading.send({ type: 'GRADED', result });
  }, [grading, payload, segment]);

  // Reaching the end schedules the review cards exactly once per segment.
  useEffect(() => {
    if (session.state.status !== 'complete' || !payload || !segment) return;
    if (recorded.current === segment.id) return;
    recorded.current = segment.id;

    const now = Date.now();
    const base = newCard(now);
    const cards: Card[] = [
      {
        id: `${segment.id}:recall`,
        userId,
        segmentId: segment.id,
        kind: 'recall',
        prompt: payload.primer.guidingQuestion,
        answer: payload.summary.thesis,
        context: payload.primer.hook,
        ...base,
        dueAt: now + DAY_MS,
        updatedAt: now,
      },
      ...payload.primer.vocabulary.slice(0, 2).map((entry, vocabIndex) => ({
        id: `${segment.id}:vocab:${vocabIndex}`,
        userId,
        segmentId: segment.id,
        kind: 'vocab' as const,
        prompt: `What does “${entry.term}” mean here?`,
        answer: entry.gloss,
        context: entry.inContext,
        ...base,
        dueAt: now + DAY_MS,
        updatedAt: now,
      })),
    ];
    void store.upsertCards(cards);
    void store.recordAttempt({
      userId,
      segmentId: segment.id,
      kind: 'quiz',
      score: session.state.quizScore,
      total: session.state.quizTotal,
      at: now,
    });
  }, [session.state, payload, segment, store, userId]);

  const goToSegment = useCallback(
    (delta: number) => {
      const next = index + delta;
      if (next < 0 || next >= segments.length) return;
      void openSegment(next);
    },
    [index, openSegment, segments.length],
  );

  const primary = useCallback(() => {
    switch (session.state.status) {
      case 'primer':
        session.send({ type: 'BEGIN' });
        break;
      case 'reading':
        session.send({ type: 'REACH_CHECKPOINT', paragraph: 0 });
        break;
      case 'checkpoint':
        session.send({ type: 'CHECKPOINT_ACK' });
        break;
      case 'summary':
        if (grading.state.status === 'graded') session.send({ type: 'SUMMARY_ACCEPTED' });
        else if (grading.state.status === 'drafting' && canSubmit(grading.state)) grading.send({ type: 'SUBMIT' });
        break;
      case 'complete':
        goToSegment(1);
        break;
      default:
        break;
    }
  }, [grading, goToSegment, session]);

  useKeyboard([
    { key: 'Escape', run: () => router.back() },
    { key: 'j', run: () => goToSegment(1), when: segments.length > 1 },
    { key: 'k', run: () => goToSegment(-1), when: index > 0 },
    { key: 'Enter', run: primary, when: session.state.status !== 'quiz' },
    {
      key: '1',
      run: () => answerByIndex(0),
      when: quiz.state.status === 'asking',
    },
    { key: '2', run: () => answerByIndex(1), when: quiz.state.status === 'asking' },
    { key: '3', run: () => answerByIndex(2), when: quiz.state.status === 'asking' },
    { key: '4', run: () => answerByIndex(3), when: quiz.state.status === 'asking' },
    { key: 'Enter', run: () => quiz.send({ type: 'NEXT' }), when: quiz.state.status === 'revealed' },
  ]);

  function answerByIndex(optionIndex: number) {
    if (quiz.state.status !== 'asking') return;
    const item = quiz.state.items[quiz.state.index];
    if (!item || optionIndex >= item.options.length) return;
    quiz.send({ type: 'SELECT', optionIndex });
  }

  const paragraphs = useMemo(
    () => (segment ? segment.content.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean) : []),
    [segment],
  );
  const checkpointAfter = Math.max(0, Math.floor(paragraphs.length / 2) - 1);
  const wide = width > 1040;

  if (loading) {
    return (
      <View style={styles.centered}>
        <Body tone="faint">Opening the book…</Body>
      </View>
    );
  }

  if (error || !book || !segment || !payload) {
    return (
      <View style={styles.centered}>
        <UICard>
          <Heading level={2}>This book could not open</Heading>
          <Body style={{ marginTop: spacing(2) }}>{error ?? 'Unknown error.'}</Body>
          <View style={{ marginTop: spacing(4) }}>
            <Button label="back to library" onPress={() => router.replace('/')} />
          </View>
        </UICard>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <Pressable onPress={() => router.replace('/')} accessibilityRole="button" accessibilityLabel="back to library">
            <Text style={styles.back}>← library</Text>
          </Pressable>
          <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
            <Text numberOfLines={1} style={styles.bookTitle}>{book.title}</Text>
            <Text style={styles.bookMeta}>
              segment {(segment.sequenceIndex + 1).toString()} of {segments.length}
              {segment.chapterTitle ? ` · ${segment.chapterTitle}` : ''}
            </Text>
          </View>
          <View style={{ minWidth: 64, alignItems: 'flex-end' }}>
            <Body size={11} tone="faint">{Math.round(sessionProgress(session.state) * 100)}%</Body>
          </View>
        </View>
        <ProgressBar value={sessionProgress(session.state)} />
      </View>

      <View style={{ flex: 1, flexDirection: 'row' }}>
        {wide ? (
          <SegmentRail
            segments={segments}
            activeIndex={index}
            onSelect={(next) => void openSegment(next)}
            bookTitle={book.title}
            author={book.author}
          />
        ) : null}

        <View style={{ flex: 1 }}>
          <ReaderBody>
            {session.state.status === 'primer' ? (
              <View>
                <Eyebrow>before you read</Eyebrow>
                <Heading level={2} style={{ marginTop: 6 }}>{payload.primer.hook}</Heading>

                <UICard tone="accent" style={{ marginTop: spacing(4) }}>
                  <Eyebrow>guiding question</Eyebrow>
                  <Body tone="ink" size={16} style={{ marginTop: 6 }}>{payload.primer.guidingQuestion}</Body>
                </UICard>

                <View style={{ marginTop: spacing(6) }}>
                  <Eyebrow>words to carry in</Eyebrow>
                  <View style={{ gap: spacing(2), marginTop: spacing(3) }}>
                    {payload.primer.vocabulary.map((entry) => (
                      <Pressable
                        key={entry.term}
                        onPress={() => setDefWord(entry.term)}
                        style={styles.vocabRow}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.vocabTerm}>{entry.term}</Text>
                          <Body size={13} style={{ marginTop: 2 }}>{entry.gloss}</Body>
                          <Body size={12} tone="faint" style={{ marginTop: 4, fontStyle: 'italic' }}>
                            “{entry.inContext}”
                          </Body>
                        </View>
                      </Pressable>
                    ))}
                    {payload.primer.vocabulary.length === 0 ? (
                      <Body size={13} tone="faint">no vocabulary flagged for this segment.</Body>
                    ) : null}
                  </View>
                </View>

                <View style={{ marginTop: spacing(6), flexDirection: 'row', gap: spacing(2), alignItems: 'center' }}>
                  <Button label="begin reading" onPress={() => session.send({ type: 'BEGIN' })} />
                  <Body size={12} tone="faint">
                    {segment.wordCount} words · about {Math.max(1, Math.round(segment.wordCount / 200))} min
                  </Body>
                </View>
              </View>
            ) : null}

            {session.state.status === 'reading' ? (
              <View>
                <Eyebrow>reading</Eyebrow>
                <Heading level={2} style={{ marginTop: 6, marginBottom: spacing(4) }}>
                  {segment.chapterTitle ?? 'This segment'}
                </Heading>

                {paragraphs.map((paragraph, paragraphIndex) => (
                  <View key={`p-${paragraphIndex}`}>
                    <ReadableParagraph text={paragraph} onWord={setDefWord} />
                    {paragraphIndex === checkpointAfter && paragraphs.length > 2 ? (
                      <UICard tone="sunken" style={{ marginBottom: spacing(4) }}>
                        <Eyebrow>pause &amp; predict</Eyebrow>
                        <Body size={14} style={{ marginTop: 6 }}>{payload.checkpoint.prompt}</Body>
                        <View style={{ marginTop: spacing(3) }}>
                          <Button
                            label="check my prediction"
                            variant="secondary"
                            compact
                            onPress={() =>
                              session.send({ type: 'REACH_CHECKPOINT', paragraph: paragraphIndex })
                            }
                          />
                        </View>
                      </UICard>
                    ) : null}
                  </View>
                ))}

                <Divider style={{ marginVertical: spacing(4) }} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing(3), flexWrap: 'wrap' }}>
                  <Body size={12} tone="faint">tap any word for a definition.</Body>
                  <Button
                    label="done — check me"
                    onPress={() => session.send({ type: 'REACH_CHECKPOINT', paragraph: paragraphs.length - 1 })}
                  />
                </View>
              </View>
            ) : null}

            {session.state.status === 'checkpoint' ? (
              <View>
                <Eyebrow>checkpoint</Eyebrow>
                <Heading level={2} style={{ marginTop: 6 }}>hold the thought</Heading>
                <Body style={{ marginTop: spacing(2) }}>{payload.checkpoint.prompt}</Body>

                <UICard style={{ marginTop: spacing(4) }}>
                  <Eyebrow>complete the sentence</Eyebrow>
                  <Body tone="ink" size={17} style={{ marginTop: 8 }}>
                    {payload.checkpoint.cloze.sentence}
                  </Body>
                  <View style={{ gap: spacing(2), marginTop: spacing(3) }}>
                    {payload.checkpoint.cloze.options.map((option, optionIndex) => {
                      const chosen = revealedCloze === optionIndex;
                      const correct = option === payload.checkpoint.cloze.answer;
                      const show = revealedCloze !== null;
                      return (
                        <Pressable
                          key={`${option}-${optionIndex}`}
                          onPress={() => setRevealedCloze(optionIndex)}
                          style={[
                            styles.option,
                            show && correct ? styles.optionCorrect : null,
                            show && chosen && !correct ? styles.optionWrong : null,
                          ]}
                        >
                          <Text style={[styles.optionText, show && chosen && !correct ? styles.optionTextWrong : null]}>{option}</Text>
                          {show && correct ? <Pill label="correct" tone="accent" /> : null}
                        </Pressable>
                      );
                    })}
                    {payload.checkpoint.cloze.options.length === 0 ? (
                      <Body size={13} tone="faint">This segment has no cloze prompt — continue below.</Body>
                    ) : null}
                  </View>
                </UICard>

                <View style={{ marginTop: spacing(4) }}>
                  <Eyebrow>your prediction (optional)</Eyebrow>
                  <TextInput
                    value={prediction}
                    onChangeText={setPrediction}
                    placeholder="where does the author go next?"
                    placeholderTextColor={colors.textMuted}
                    multiline
                    style={styles.textArea}
                  />
                </View>

                <View style={{ marginTop: spacing(4), flexDirection: 'row', gap: spacing(2) }}>
                  <Button label="continue to the check" onPress={() => session.send({ type: 'CHECKPOINT_ACK' })} />
                </View>
              </View>
            ) : null}

            {session.state.status === 'quiz' ? (
              <View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Eyebrow>
                    comprehension · {quizProgress(quiz.state).current}/{quizProgress(quiz.state).total}
                  </Eyebrow>
                  {payload.generatedBy === 'remote' ? (
                    <Pill label="Model-generated" tone="gold" />
                  ) : (
                    <Pill label="Rule-based" />
                  )}
                </View>

                {quiz.state.status === 'asking' || quiz.state.status === 'revealed'
                  ? renderQuizItem(quiz.state)
                  : null}

                {quiz.state.status === 'finished' ? (
                  <View style={{ marginTop: spacing(4) }}>
                    <Body>scoring…</Body>
                  </View>
                ) : null}
              </View>
            ) : null}

            {session.state.status === 'summary' ? (
              <View>
                <Eyebrow>in your own words</Eyebrow>
                <Heading level={2} style={{ marginTop: 6 }}>Two sentences, no copying</Heading>
                <Body style={{ marginTop: spacing(2) }}>
                  quiz: {session.state.quizScore}/{session.state.quizTotal}. Now compress the passage — this is
                  where comprehension actually shows up.
                </Body>

                <View style={{ flexDirection: 'row', gap: 6, marginTop: spacing(3), flexWrap: 'wrap' }}>
                  {payload.summary.rubric.map((rule) => (
                    <Pill key={rule} label={rule} />
                  ))}
                </View>

                {grading.state.status === 'drafting' || grading.state.status === 'queued' || grading.state.status === 'failed' ? (
                  <View style={{ marginTop: spacing(4) }}>
                    <TextInput
                      value={grading.state.text}
                      onChangeText={(text) => grading.send({ type: 'EDIT', text })}
                      placeholder="The author argues that…"
                      placeholderTextColor={colors.textMuted}
                      multiline
                      style={[styles.textArea, { minHeight: 130 }]}
                    />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing(2) }}>
                      <Body size={12} tone="faint">
                        {grading.state.wordCount}/{MAX_SUMMARY_WORDS} words · minimum {MIN_SUMMARY_WORDS}
                      </Body>
                      <Button
                        label="grade my summary"
                        compact
                        disabled={!canSubmit(grading.state)}
                        onPress={() => grading.send({ type: 'SUBMIT' })}
                      />
                    </View>
                    {grading.state.status === 'queued' ? (
                      <Body size={12} tone="faint" style={{ marginTop: 6 }}>
                        saved on this device — grade it again when you are back online.
                      </Body>
                    ) : null}
                  </View>
                ) : null}

                {grading.state.status === 'submitting' ? (
                  <Body style={{ marginTop: spacing(4) }}>grading against the rubric…</Body>
                ) : null}

                {grading.state.status === 'graded' ? (
                  <View style={{ marginTop: spacing(4) }}>
                    <UICard tone="sunken">
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Heading level={3}>{Math.round(grading.state.result.score * 100)}%</Heading>
                        <Pill
                          label={grading.state.result.passed ? 'Meets the bar' : 'Needs another pass'}
                          tone={grading.state.result.passed ? 'accent' : 'gold'}
                        />
                      </View>
                      <View style={{ gap: 6, marginTop: spacing(2) }}>
                        {grading.state.result.feedback.map((line) => (
                          <Body key={line} size={13}>• {line}</Body>
                        ))}
                      </View>
                      {grading.state.result.evidence.length > 0 ? (
                        <View style={{ marginTop: spacing(3) }}>
                          <Eyebrow>what the text says</Eyebrow>
                          {grading.state.result.evidence.map((quote) => (
                            <Text key={quote} style={styles.quote}>“{quote}”</Text>
                          ))}
                        </View>
                      ) : null}
                    </UICard>

                    <View style={{ flexDirection: 'row', gap: spacing(2), marginTop: spacing(4) }}>
                      <Button label="complete segment" onPress={() => session.send({ type: 'SUMMARY_ACCEPTED' })} />
                      <Button
                        label="Skip"
                        variant="ghost"
                        onPress={() => session.send({ type: 'SUMMARY_SKIPPED' })}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {session.state.status === 'complete' ? (
              <View>
                <Eyebrow>segment complete</Eyebrow>
                <Heading level={2} style={{ marginTop: 6 }}>
                  {session.state.quizScore}/{session.state.quizTotal} correct
                </Heading>
                <Body style={{ marginTop: spacing(2) }}>
                  Three cards were scheduled for review: the segment’s guiding question and its key
                  vocabulary.
                </Body>

                <UICard tone="accent" style={{ marginTop: spacing(4) }}>
                  <Eyebrow>the claim to remember</Eyebrow>
                  <Body tone="ink" size={16} style={{ marginTop: 6 }}>{payload.summary.thesis}</Body>
                </UICard>

                <View style={{ flexDirection: 'row', gap: spacing(2), marginTop: spacing(6), flexWrap: 'wrap' }}>
                  {index + 1 < segments.length ? (
                    <Button
                      label={`next segment (${index + 2}/${segments.length})`}
                      onPress={() => goToSegment(1)}
                    />
                  ) : (
                    <Button label="back to library" onPress={() => router.replace('/')} />
                  )}
                  <Button label="review now" variant="secondary" onPress={() => router.push('/review')} />
                </View>
              </View>
            ) : null}
          </ReaderBody>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerInner}>
          <Body size={11}>{session.state.status.toLowerCase()}</Body>
          {Platform.OS === 'web' ? (
            <View style={{ flexDirection: 'row', gap: spacing(3), alignItems: 'center' }}>
              <Kbd>J</Kbd>
              <Kbd>K</Kbd>
              <Body size={11} tone="faint">segments</Body>
              <Kbd>1–4</Kbd>
              <Kbd>⏎</Kbd>
            </View>
          ) : null}
        </View>
      </View>

      <DefineSheet word={defWord} onClose={() => setDefWord(null)} />
    </View>
  );

  function renderQuizItem(state: typeof quiz.state) {
    if (state.status === 'asking' || state.status === 'revealed') {
      const item = state.items[state.index];
      if (!item) return null;
      const revealed = state.status === 'revealed';
      return (
        <View style={{ marginTop: spacing(4) }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pill
              label={TIER_LABELS[item.tier]}
              tone={item.tier === 'literal' ? 'neutral' : item.tier === 'inference' ? 'gold' : 'accent'}
            />
            <Body size={12} tone="faint" style={{ alignSelf: 'center' }}>{TIER_HINTS[item.tier]}</Body>
          </View>

          <Heading level={2} style={{ marginTop: spacing(3) }}>{item.stem}</Heading>

          <View style={{ gap: spacing(2), marginTop: spacing(4) }}>
            {item.options.map((option, optionIndex) => {
              const isChosen = revealed && state.last.optionIndex === optionIndex;
              const isAnswer = revealed && optionIndex === item.answerIndex;
              return (
                <Pressable
                  key={`${optionIndex}-${option}`}
                  disabled={revealed}
                  onPress={() => quiz.send({ type: 'SELECT', optionIndex })}
                  style={[
                    styles.option,
                    isAnswer ? styles.optionCorrect : null,
                    isChosen && !isAnswer ? styles.optionWrong : null,
                  ]}
                >
                  <View style={styles.optionIndex}>
                    <Text style={styles.optionIndexText}>{optionIndex + 1}</Text>
                  </View>
                  <Text style={[styles.optionText, { flex: 1 }, isChosen && !isAnswer ? styles.optionTextWrong : null]}>{option}</Text>
                  {isAnswer ? <Pill label="answer" tone="accent" /> : null}
                </Pressable>
              );
            })}
          </View>

          {revealed ? (
            <UICard tone="sunken" style={{ marginTop: spacing(4) }}>
              <Eyebrow>why</Eyebrow>
              <Body size={14} style={{ marginTop: 6 }}>{item.rationale}</Body>
              <Text style={styles.quote}>“{item.evidence}”</Text>
              <View style={{ marginTop: spacing(3) }}>
                <Button
                  label={state.index + 1 >= state.items.length ? 'See results' : 'Next question'}
                  onPress={() => quiz.send({ type: 'NEXT' })}
                />
              </View>
            </UICard>
          ) : null}
        </View>
      );
    }
    return null;
  }
}

function ReaderBody({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ alignItems: 'center', flex: 1 }}>
        <View style={{ width: '100%', maxWidth: LAYOUT.content, padding: spacing(4), paddingBottom: 96 }}>
          {children}
        </View>
      </View>
    </View>
  );
}

function SegmentRail({
  segments,
  activeIndex,
  onSelect,
  bookTitle,
  author,
}: {
  segments: Segment[];
  activeIndex: number;
  onSelect: (index: number) => void;
  bookTitle: string;
  author: string;
}) {
  return (
    <View style={styles.rail}>
      <Eyebrow>contents</Eyebrow>
      <Text style={styles.railTitle}>{bookTitle}</Text>
      <Body size={12} tone="faint">{author}</Body>
      <Divider style={{ marginVertical: spacing(3) }} />
      <View style={{ gap: 2 }}>
        {segments.map((segment, index) => {
          const active = index === activeIndex;
          return (
            <Pressable
              key={segment.id}
              onPress={() => onSelect(index)}
              style={[styles.railItem, active ? styles.railItemActive : null]}
            >
              <Text style={[styles.railIndex, active ? { color: colors.text } : null]}>
                {(index + 1).toString().padStart(2, '0')}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.railLabel, active ? { color: colors.text, fontWeight: '600' } : null]}
              >
                {segment.chapterTitle ?? `Segment ${index + 1}`}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center', padding: spacing(4) },
  topBar: {
    borderBottomWidth: LAYOUT.hairline,
    borderBottomColor: colors.border,
    backgroundColor: colors.canvas,
    paddingTop: Platform.OS === 'web' ? spacing(3) : 52,
    paddingHorizontal: LAYOUT.gutter,
    paddingBottom: spacing(2),
  },
  topBarInner: { flexDirection: 'row', alignItems: 'center', gap: spacing(3), maxWidth: 1180, width: '100%', alignSelf: 'center' },
  back: { ...typeStyle('label'), color: colors.textMuted },
  bookTitle: { ...typeStyle('title'), color: colors.text },
  bookMeta: { ...typeStyle('micro'), color: colors.textMuted, marginTop: 1 },
  rail: {
    width: 240,
    borderRightWidth: LAYOUT.hairline,
    borderRightColor: colors.border,
    padding: LAYOUT.gutter,
    backgroundColor: colors.canvas,
  },
  railTitle: { ...typeStyle('title'), color: colors.text, marginTop: spacing(1) },
  railItem: {
    flexDirection: 'row', gap: spacing(2), paddingVertical: spacing(2), paddingHorizontal: spacing(2),
    borderLeftWidth: 2, borderLeftColor: 'transparent',
  },
  railItemActive: { borderLeftColor: colors.text },
  railIndex: { ...typeStyle('micro', 'mono'), color: colors.textMuted, marginTop: 2 },
  railLabel: { ...typeStyle('label'), color: colors.textMuted, flex: 1 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: spacing(3), minHeight: LAYOUT.row,
    borderTopWidth: LAYOUT.hairline, borderTopColor: colors.border,
    paddingVertical: spacing(3), paddingHorizontal: spacing(3),
  },
  optionCorrect: { backgroundColor: colors.inverse, borderTopColor: colors.inverse },
  optionWrong: { borderTopColor: colors.borderStrong, opacity: 0.6 },
  optionIndex: {
    width: 22, height: 22, borderRadius: RADII.full, borderWidth: 1,
    borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center',
  },
  optionIndexText: { ...typeStyle('micro', 'mono'), color: colors.textMuted, textAlign: 'center' },
  optionText: { ...typeStyle('title'), color: colors.text, flex: 1 },
  optionTextWrong: { textDecorationLine: 'line-through', color: colors.textMuted },
  quote: {
    ...typeStyle('body'), color: colors.textMuted, marginTop: spacing(2),
    borderLeftWidth: 1, borderLeftColor: colors.borderStrong, paddingLeft: spacing(3),
  },
  textArea: {
    borderBottomWidth: 2, borderBottomColor: colors.borderStrong, backgroundColor: 'transparent',
    paddingVertical: spacing(3), paddingHorizontal: 0, fontFamily: typeStyle('body').fontFamily,
    fontSize: 15, lineHeight: 24, color: colors.text, minHeight: 90, textAlignVertical: 'top',
  },
  vocabRow: {
    flexDirection: 'row', borderTopWidth: LAYOUT.hairline, borderTopColor: colors.border,
    paddingVertical: spacing(3),
  },
  vocabTerm: { ...typeStyle('title'), color: colors.text },
  footer: {
    borderTopWidth: LAYOUT.hairline, borderTopColor: colors.border, backgroundColor: colors.canvas,
    paddingVertical: spacing(1), paddingHorizontal: LAYOUT.gutter,
  },
  footerInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1180, width: '100%', alignSelf: 'center' },
});
