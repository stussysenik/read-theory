# Read Theory

A reading-comprehension trainer. Load a book, get it segmented into short
lessons, read with a primer and a checkpoint, prove comprehension with tiered
questions, then review what you forgot on a spaced schedule.

Expo (iOS · Android · Web) · Drizzle ORM · SQLite on device · Turso (libSQL) optional.

## Run it

```bash
npm install
npm run web        # localhost:8082, or whatever port Expo picks
npm run ios        # or: npm run android
```

Three public-domain books are seeded on first open, so the whole loop works
without importing anything: *Meditations* (Long), *The Elements of Style*
(Strunk, 1918), *Self-Reliance* (Emerson).

```bash
npm test           # 39 domain + ingest assertions, no test framework
npm run typecheck  # tsc --noEmit
npm run check      # both
npm run machines   # print every state machine and its legal events
```

## The point of this build: explicit state

Seven flows that are normally a pile of booleans are finite state machines with
guarded transitions, exhaustive states and a pure reducer:

| Machine | Models |
| --- | --- |
| `library` | booting → ready \| empty \| failed |
| `ingest` | pick → extract → segment → enrich → ready, plus cancel/fail |
| `session` | primer → reading → checkpoint → quiz → summary → complete |
| `quiz` | asking → revealed → … → finished |
| `review` | spaced-repetition prompt/reveal/grade loop |
| `grading` | written summary: draft → submit → graded \| queued offline |
| `sync` | local_only → syncing → synced \| offline \| error |

Full inventory, rationale and the design references behind each decision:
[docs/state-machines.md](docs/state-machines.md). The in-app `/machines` screen
and `npm run machines` both read the same registry, so documentation cannot
drift from behaviour.

```ts
const machine: Machine<S, E> = {
  id: 'quiz',
  initial: startQuiz([]),
  accepts: { asking: ['SELECT', 'RESTART'], revealed: ['NEXT'], finished: [] },
  reduce: (state, event) => /* pure */,
};
```

`reduce` never performs I/O. Effects live in the screen, keyed on the state they
land in. An illegal event throws with the machine, state and legal events named;
the React binding logs it instead of crashing the UI.

## Architecture

```
Expo app (src/app)
  ├─ screens ──useMachine──► src/domain/machines/*   (pure, tested)
  ├─ src/ui                                            design tokens + primitives
  └─ src/data/store.ts  ── the persistence seam ──┐
                                                  ├─ createStore.native.ts → Drizzle + expo-sqlite
                                                  └─ createStore.web.ts    → localStorage tables
src/db/schema.ts    ← one Drizzle schema, mirrored by src/db/migrations.ts
src/domain/*        ← segmentation, SM-2, payload contract, scoring (no React, no DB)
src/ingest/*        ← the only file-aware code
```

Everything below `src/app` is testable without a device. `src/data/store.ts` is
the only interface the screens know, so the cloud store can be swapped in
without touching a screen.

### Data

- **Device:** SQLite via `expo-sqlite`, queried with Drizzle. Local writes are
  instant and work offline; `progress.stage` is what makes resume exact.
- **Web:** the SPA uses a small durable key-value store behind the same
  `Store` interface, because expo-sqlite on web requires WASM plus
  cross-origin-isolation headers — a bad trade for a linkable demo.
- **Turso:** optional. With credentials set, `drizzle-kit` pushes the same
  schema and the `sync` machine reports the truth instead of pretending.

```bash
TURSO_DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… npm run db:push
```

The `sync` machine ships with states, labels and tests but no scheduler — it is
wired to report `local_only` until you give it a driver. That is deliberate:
a "Synced" badge that lies is worse than no badge.

## Ingestion

1. **Pick** a `.txt`, `.md`, `.html` or `.pdf`.
2. **Extract** text. PDFs are decoded in the browser with `unpdf` (pdf.js), page
   by page, with running heads and page numbers stripped.
3. **Segment** at chapter headings, then paragraph breaks, then sentence
   boundaries — target 650 words, never a fragment. A runt tail merges into its
   predecessor instead of becoming a two-sentence "lesson".
4. **Enrich** each segment into a payload: primer, vocabulary, checkpoint
   cloze, tiered quiz items, summary rubric.
5. **Save** book + segments + payloads in one write.

Enrichment has two interchangeable producers behind one contract:

```ts
type LearningPayload = {
  version: 1;
  generatedBy: 'heuristic' | 'remote';
  primer: { hook: string; guidingQuestion: string; vocabulary: VocabEntry[] };
  checkpoint: { prompt: string; cloze: ClozeItem };
  quiz: QuizItem[];       // literal | inference | structure, each with verbatim evidence
  summary: { thesis: string; rubric: string[] };
};
```

The rule-based generator always works offline; set `EXPO_PUBLIC_ENRICH_URL` to a
`POST {title, chapterTitle, content} → LearningPayload` endpoint and model output
flows through the same `validatePayload` gate. Invalid output falls back to rules
with a note, never to a broken quiz.

**Known limits, stated plainly:**

- PDF extraction is web-only. On device, import `.txt`/`.md` or paste text; the
  native handler (`src/ingest/pdf.native.ts`) throws a typed error that says so.
  A server extractor or native OCR module slots in there without touching a screen.
- Scanned PDFs without a text layer are rejected with an OCR message rather than
  silently producing empty lessons.
- No accounts. One demo user, like a portfolio demo should be.
- The rule-based quiz is genuinely rule-based: cloze, main-idea and detail items.
  Inference-tier items ship only in the curated demo payloads until a model is wired in.

## Interaction

- **Reading:** tap any word for a definition (Free Dictionary API, no key).
- **Keyboard (web):** `J`/`K` move between segments, `1–4` answer, `Enter`
  continues, `Space` reveals a review card, `Esc` leaves.
- **Review:** SM-2. Again → 1 day and a lapse; Good → 1 day, 6 days, then
  `interval × ease`.
- **Summary:** graded against the segment's thesis with verbatim evidence
  quotes, so the score is checkable against the text.
