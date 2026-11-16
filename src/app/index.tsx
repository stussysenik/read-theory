import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { summarizeBooks } from '../data/store';
import { IngestError, buildBook } from '../ingest/build';
import { pickAndExtract } from '../ingest';
import { buildHeuristicPayload } from '../domain/learning';
import { ingestMachine, ingestLabel } from '../domain/machines/ingest';
import { useLibrary } from '../state/useLibrary';
import { useMachine } from '../state/useMachine';
import {
  Body,
  Button,
  Card,
  Divider,
  EmptyState,
  Eyebrow,
  Heading,
  Pill,
  ProgressBar,
  Screen,
  Kbd,
} from '../ui/components';
import { colors, radius, space, type } from '../ui/tokens';

/**
 * The shelf. One primary action (continue reading), one secondary (import),
 * and the state of any import always visible — the three things a learner
 * needs before they trust the app with a 400-page book.
 */
export default function LibraryScreen() {
  const { books, stats, refresh, store, userId, ready } = useLibrary();
  const ingest = useMachine(ingestMachine);
  const [pasteOpen, setPasteOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    void refresh();
  }, [ready, refresh]);

  const persist = useCallback(
    async (text: string, fileName: string, source: 'pdf' | 'text') => {
      const built = buildBook({
        title: fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ') || 'Imported book',
        text,
        source,
        userId,
        now: Date.now(),
      });
      await store.saveBook(built);
      await refresh();
      ingest.send({
        type: 'SAVED',
        bookId: built.book.id,
        title: built.book.title,
        segmentCount: built.segments.length,
      });
      router.push({ pathname: '/read/[bookId]', params: { bookId: built.book.id } });
    },
    [ingest, refresh, store, userId],
  );

  const runImport = useCallback(async () => {
    ingest.send({ type: 'PICK' });
    try {
      const file = await pickAndExtract((progress) => ingest.send({ type: 'READ_PROGRESS', progress }));
      if (!file) {
        ingest.send({ type: 'PICK_CANCELLED' });
        return;
      }
      ingest.send({ type: 'PICKED', source: file.source });
      const chapters = new Set(file.text.match(/^(chapter|book|part)\b.*$/gim) ?? []);
      ingest.send({
        type: 'EXTRACTED',
        wordCount: file.text.trim().split(/\s+/).length,
        chapterCount: chapters.size,
      });
      await persist(file.text, file.source.fileName, file.source.kind);
    } catch (cause) {
      const message =
        cause instanceof IngestError ? cause.message : cause instanceof Error ? cause.message : 'Import failed';
      ingest.send({
        type: 'FAILED',
        stage: 'extract',
        message,
        retryable: false,
      });
    }
  }, [ingest, persist]);

  const importing = ['picking', 'extracting', 'segmenting', 'enriching'].includes(ingest.state.status);
  const attention =
    ingest.state.status === 'ready' ||
    ingest.state.status === 'failed' ||
    ingest.state.status === 'cancelled';

  return (
    <Screen maxWidth={980}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Eyebrow>Read Theory</Eyebrow>
          <Heading>Read closely. Prove it.</Heading>
          <Body style={{ marginTop: 6, maxWidth: 520 }}>
            Any book becomes short lessons with a primer, a comprehension check and a review queue that
            remembers what you forgot.
          </Body>
        </View>
        <View style={styles.headerActions}>
          <Button
            label={stats && stats.dueCards > 0 ? `Review · ${stats.dueCards}` : 'Review'}
            variant={stats && stats.dueCards > 0 ? 'primary' : 'secondary'}
            onPress={() => router.push('/review')}
          />
          <Button label="Machines" variant="ghost" onPress={() => router.push('/machines')} />
        </View>
      </View>

      <View style={styles.statsRow}>
        <Stat label="Segments read" value={stats ? String(stats.segmentsRead) : '—'} />
        <Stat label="Minutes" value={stats ? String(stats.minutesRead) : '—'} />
        <Stat
          label="Quiz average"
          value={stats?.averageQuizScore != null ? `${Math.round(stats.averageQuizScore * 100)}%` : '—'}
        />
        <Stat label="Due today" value={stats ? String(stats.dueCards) : '—'} tone={stats && stats.dueCards > 0 ? 'gold' : 'neutral'} />
      </View>

      <Card style={{ marginTop: space.xl }}>
        <View style={styles.importRow}>
          <View style={{ flex: 1, minWidth: 200 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Body tone="ink" size={16}>Import a book</Body>
              {Platform.OS === 'web' ? <Pill label="PDF · TXT · MD" /> : <Pill label="TXT · MD · paste" />}
            </View>
            <Body size={13} style={{ marginTop: 4 }}>
              Text is split at chapter and paragraph boundaries into ~650-word lessons, then checked
              before you read it.
            </Body>
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button
              label={importing ? ingestLabel(ingest.state) : 'Choose file'}
              onPress={runImport}
              disabled={importing}
              compact
            />
            <Button label="Paste text" variant="secondary" onPress={() => setPasteOpen((open) => !open)} compact />
            {importing ? (
              <Button label="Cancel" variant="ghost" onPress={() => ingest.send({ type: 'CANCEL' })} compact />
            ) : null}
          </View>
        </View>

        {importing ? (
          <View style={{ marginTop: space.md }}>
            <ProgressBar value={ingest.state.status === 'extracting' ? ingest.state.progress : 0.6} />
            <Body size={12} tone="faint" style={{ marginTop: 6 }}>
              {ingestLabel(ingest.state)}
            </Body>
          </View>
        ) : null}

        {attention ? (
          <View style={{ marginTop: space.md }}>
            <Body size={13} tone={ingest.state.status === 'failed' ? 'ink' : 'soft'}>
              {ingest.state.status === 'failed'
                ? `${ingestLabel(ingest.state)} — ${ingest.state.message}`
                : ingestLabel(ingest.state)}
            </Body>
            {ingest.state.status === 'failed' ? (
              <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
                <Button label="Dismiss" variant="ghost" compact onPress={() => ingest.send({ type: 'RESET' })} />
              </View>
            ) : null}
          </View>
        ) : null}

        {pasteOpen ? (
          <PasteImport
            onSubmit={async (title, text) => {
              setPasteOpen(false);
              ingest.send({ type: 'PICK' });
              const source = { kind: 'text' as const, fileName: `${title}.txt`, mime: 'text/plain', sizeBytes: text.length };
              ingest.send({ type: 'PICKED', source });
              ingest.send({ type: 'EXTRACTED', wordCount: text.trim().split(/\s+/).length, chapterCount: 0 });
              try {
                await persist(text, title, 'text');
              } catch (cause) {
                ingest.send({
                  type: 'FAILED',
                  stage: 'segment',
                  message: cause instanceof Error ? cause.message : 'Could not build the book',
                  retryable: false,
                });
              }
            }}
          />
        ) : null}
      </Card>

      <View style={{ marginTop: space.xxl, marginBottom: space.md, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Heading level={2}>Your shelf</Heading>
        <Body size={12} tone="faint">
          {books.length} {books.length === 1 ? 'book' : 'books'}
        </Body>
      </View>

      {books.length === 0 ? (
        <EmptyState
          title="Nothing on the shelf yet"
          body="Import a text or paste a chapter. The three demo books are public domain and load automatically — if the shelf is empty, the seed failed to write."
          action={<Button label="Import a file" onPress={runImport} />}
        />
      ) : (
        <View style={{ gap: space.md }}>
          {books.map((summary) => {
            const total = Math.max(1, summary.book.totalSegments);
            const progress = summary.completedSegments / total;
            const done = summary.completedSegments >= summary.book.totalSegments;
            return (
              <Card key={summary.book.id}>
                <View style={styles.bookRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
                      <Heading level={3}>{summary.book.title}</Heading>
                      {done ? <Pill label="Finished" tone="accent" /> : null}
                      {summary.book.source === 'seed' ? <Pill label="Demo" /> : null}
                      {summary.book.source === 'pdf' ? <Pill label="PDF" /> : null}
                    </View>
                    <Body size={13} style={{ marginTop: 2 }}>
                      {summary.book.author}
                    </Body>
                    <View style={{ marginTop: space.md, maxWidth: 420 }}>
                      <ProgressBar value={progress} />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                        <Body size={12} tone="faint">
                          {summary.completedSegments}/{summary.book.totalSegments} segments ·{' '}
                          {Math.max(1, Math.round(summary.book.wordCount / 200))} min
                        </Body>
                        <Body size={12} tone="faint">
                          {done ? 'Revisit anytime' : `Next: segment ${summary.nextSegmentIndex + 1}`}
                        </Body>
                      </View>
                    </View>
                  </View>
                  <View style={{ marginLeft: space.md }}>
                    <Button
                      label={done ? 'Revisit' : summary.completedSegments > 0 ? 'Continue' : 'Start reading'}
                      compact
                      onPress={() =>
                        router.push({
                          pathname: '/read/[bookId]',
                          params: {
                            bookId: summary.book.id,
                            segment: String(summary.nextSegmentIndex),
                          },
                        })
                      }
                    />
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      <Divider style={{ marginVertical: space.xl }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingBottom: space.xxl }}>
        <Hint keys="J K" label="Move between segments" />
        <Hint keys="1–4" label="Answer" />
        <Hint keys="Enter" label="Continue" />
      </View>
    </Screen>
  );
}

function Stat({ label, value, tone = 'neutral' }: { label: string; value: string; tone?: 'neutral' | 'gold' }) {
  return (
    <View style={[styles.stat, tone === 'gold' ? { backgroundColor: colors.goldSoft, borderColor: '#EBDCB4' } : null]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Hint({ keys, label }: { keys: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Kbd>{keys}</Kbd>
      <Body size={12} tone="faint">{label}</Body>
    </View>
  );
}

function PasteImport({ onSubmit }: { onSubmit: (title: string, text: string) => void }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const words = text.trim().length === 0 ? 0 : text.trim().split(/\s+/).length;

  return (
    <View style={{ marginTop: space.lg, gap: space.sm }}>
      <Divider />
      <Text style={styles.inputLabel}>Title</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Chapter one"
        placeholderTextColor={colors.inkFaint}
        style={styles.input}
      />
      <Text style={styles.inputLabel}>Text</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Paste a chapter, an essay, or an article…"
        placeholderTextColor={colors.inkFaint}
        multiline
        style={[styles.input, { minHeight: 140, textAlignVertical: 'top' }]}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Body size={12} tone="faint">
          {words} words · about {Math.max(1, Math.round(words / 200))} min
        </Body>
        <Button
          label="Build lessons"
          compact
          disabled={words < 60 || title.trim().length === 0}
          onPress={() => onSubmit(title.trim(), text)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, flexWrap: 'wrap' },
  headerActions: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  statsRow: { flexDirection: 'row', gap: space.sm, marginTop: space.xl, flexWrap: 'wrap' },
  stat: {
    flex: 1,
    minWidth: 120,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.md,
  },
  statValue: { fontFamily: type.serif, fontSize: 24, color: colors.ink },
  statLabel: { fontFamily: type.sans, fontSize: 11, color: colors.inkFaint, marginTop: 2, letterSpacing: 0.3 },
  importRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  bookRow: { flexDirection: 'row', alignItems: 'flex-start' },
  inputLabel: { fontFamily: type.sans, fontSize: 11, color: colors.inkFaint, textTransform: 'uppercase', letterSpacing: 0.8 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    fontFamily: type.sans,
    fontSize: 14,
    color: colors.ink,
  },
});
