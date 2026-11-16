import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { summarizeBooks } from '../data/store';
import { IngestError, buildBook } from '../ingest/build';
import { pickAndExtract } from '../ingest';
import { ingestMachine, ingestLabel } from '../domain/machines/ingest';
import { useLibrary } from '../state/useLibrary';
import { useMachine } from '../state/useMachine';
import {
  Body,
  Button,
  Divider,
  EmptyState,
  Eyebrow,
  Heading,
  Kbd,
  Pill,
  ProgressBar,
  Row,
  Screen,
  Stat,
} from '../ui/components';
import { colors, spacing, typeStyle } from '../ui/tokens';

/**
 * The shelf. Two numerals open the screen; one row imports; every book is a
 * hairline row. The import state is always visible — a learner needs it before
 * trusting the app with a 400-page book.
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
      ingest.send({ type: 'FAILED', stage: 'extract', message, retryable: false });
    }
  }, [ingest, persist]);

  const importing = ['picking', 'extracting', 'segmenting', 'enriching'].includes(ingest.state.status);
  const attention =
    ingest.state.status === 'ready' ||
    ingest.state.status === 'failed' ||
    ingest.state.status === 'cancelled';

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 220 }}>
          <Eyebrow>read theory</Eyebrow>
          <Heading style={{ marginTop: spacing(2) }}>read closely. prove it.</Heading>
          <Body size={13} style={{ marginTop: spacing(2), maxWidth: 440 }}>
            any book becomes short lessons: a primer, a comprehension check and a review queue that
            remembers what you forgot.
          </Body>
        </View>
        <View style={styles.headerActions}>
          <Button
            label={stats && stats.dueCards > 0 ? `review · ${stats.dueCards}` : 'review'}
            variant={stats && stats.dueCards > 0 ? 'primary' : 'secondary'}
            onPress={() => router.push('/review')}
          />
          <Button label="machines" variant="quiet" compact onPress={() => router.push('/machines')} />
        </View>
      </View>

      <View style={styles.hero}>
        <Stat value={stats ? String(stats.segmentsRead) : '—'} label="segments read" />
        <Stat
          value={stats ? String(stats.dueCards).padStart(2, '0') : '—'}
          label="due today"
          style={{ alignItems: 'flex-end' }}
        />
      </View>

      <Row style={{ marginTop: spacing(7), alignItems: 'flex-start' }}>
        <View style={{ flex: 1, minWidth: 180 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(2), flexWrap: 'wrap' }}>
            <Text style={typeStyle('title')}>import a book</Text>
            <Pill label={Platform.OS === 'web' ? 'pdf · txt · md' : 'txt · md · paste'} />
          </View>
          <Body size={12} style={{ marginTop: 2 }}>
            split at chapter and paragraph boundaries into lessons of about 650 words.
          </Body>
        </View>
        <View style={styles.importActions}>
          <Button
            label={importing ? ingestLabel(ingest.state) : 'choose file'}
            onPress={runImport}
            disabled={importing}
            compact
          />
          <Button label="paste text" variant="secondary" compact onPress={() => setPasteOpen((open) => !open)} />
          {importing ? (
            <Button label="cancel" variant="quiet" compact onPress={() => ingest.send({ type: 'CANCEL' })} />
          ) : null}
        </View>
      </Row>

      {importing ? (
        <View style={{ marginTop: spacing(3) }}>
          <ProgressBar value={ingest.state.status === 'extracting' ? ingest.state.progress : 0.6} />
          <Body size={12} style={{ marginTop: spacing(2) }}>
            {ingestLabel(ingest.state)}
          </Body>
        </View>
      ) : null}

      {attention ? (
        <View style={{ marginTop: spacing(3) }}>
          <Body size={13} tone={ingest.state.status === 'failed' ? 'ink' : 'soft'}>
            {ingest.state.status === 'failed'
              ? `${ingestLabel(ingest.state)} — ${ingest.state.message}`
              : ingestLabel(ingest.state)}
          </Body>
          {ingest.state.status === 'failed' ? (
            <Button
              label="dismiss"
              variant="quiet"
              compact
              onPress={() => ingest.send({ type: 'RESET' })}
            />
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

      <Row last style={{ marginTop: spacing(8) }}>
        <Heading level={3}>on the shelf</Heading>
        <Body size={12} style={{ marginLeft: 'auto' }}>
          {books.length} {books.length === 1 ? 'book' : 'books'}
        </Body>
      </Row>

      {books.length === 0 ? (
        <EmptyState
          title="nothing on the shelf yet"
          body="import a text or paste a chapter. the three demo books are public domain and load automatically — if the shelf is empty, the seed failed to write."
          action={<Button label="import a file" onPress={runImport} />}
        />
      ) : (
        <View>
          {books.map((summary) => {
            const total = Math.max(1, summary.book.totalSegments);
            const progress = summary.completedSegments / total;
            const done = summary.completedSegments >= summary.book.totalSegments;
            return (
              <Row key={summary.book.id} style={{ alignItems: 'flex-start' }} last>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(2), flexWrap: 'wrap' }}>
                    <Text style={typeStyle('title')}>{summary.book.title}</Text>
                    {done ? <Pill label="finished" tone="accent" /> : null}
                    {summary.book.source === 'seed' ? <Pill label="demo" /> : null}
                    {summary.book.source === 'pdf' ? <Pill label="pdf" /> : null}
                  </View>
                  <Body size={12} style={{ marginTop: 2 }}>
                    {summary.book.author}
                  </Body>
                  <View style={{ marginTop: spacing(3), maxWidth: 380 }}>
                    <ProgressBar value={progress} />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing(2) }}>
                      <Body size={11}>
                        {summary.completedSegments}/{summary.book.totalSegments} segments ·{' '}
                        {Math.max(1, Math.round(summary.book.wordCount / 200))} min
                      </Body>
                      <Body size={11}>
                        {done ? 'revisit anytime' : `next: ${summary.nextSegmentIndex + 1}`}
                      </Body>
                    </View>
                  </View>
                </View>
                <Button
                  label={done ? 'revisit' : summary.completedSegments > 0 ? 'continue' : 'start'}
                  variant="quiet"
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
              </Row>
            );
          })}
        </View>
      )}

      <Divider style={{ marginVertical: spacing(8) }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing(4), paddingBottom: spacing(8) }}>
        <Hint keys="J K" label="move between segments" />
        <Hint keys="1–4" label="answer" />
        <Hint keys="Enter" label="continue" />
      </View>
    </Screen>
  );
}

function Hint({ keys, label }: { keys: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(2) }}>
      <Kbd>{keys}</Kbd>
      <Body size={11}>{label}</Body>
    </View>
  );
}

function PasteImport({ onSubmit }: { onSubmit: (title: string, text: string) => void }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const words = text.trim().length === 0 ? 0 : text.trim().split(/\s+/).length;

  return (
    <View style={{ marginTop: spacing(5), gap: spacing(2) }}>
      <Divider />
      <Text style={[typeStyle('micro'), { color: colors.textMuted }]}>title</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="chapter one"
        placeholderTextColor={colors.textSubtle}
        style={styles.input}
      />
      <Text style={[typeStyle('micro'), { color: colors.textMuted }]}>text</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="paste a chapter, an essay, or an article…"
        placeholderTextColor={colors.textSubtle}
        multiline
        style={[styles.input, { minHeight: 140, textAlignVertical: 'top' }]}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Body size={12}>
          {words} words · about {Math.max(1, Math.round(words / 200))} min
        </Body>
        <Button
          label="build lessons"
          compact
          disabled={words < 60 || title.trim().length === 0}
          onPress={() => onSubmit(title.trim(), text)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing(4), flexWrap: 'wrap' },
  headerActions: { flexDirection: 'row', gap: spacing(2), alignItems: 'center' },
  hero: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: spacing(8),
  },
  importActions: { flexDirection: 'row', gap: spacing(2), flexWrap: 'wrap' },
  input: {
    borderBottomWidth: 2,
    borderBottomColor: colors.borderStrong,
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingVertical: spacing(2),
    fontFamily: typeStyle('body').fontFamily,
    fontSize: 15,
    color: colors.text,
  },
});
