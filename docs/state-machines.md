# The state machines in Read Theory

The app has seven flows. In a first draft each one was a handful of booleans and a
`useState` per screen — `loading`, `error`, `showAnswer`, `index`, `finished`.
Every bug that pattern produces eventually showed up: an empty state flashing
before the shelf, an answer shown with no question under it, a 400-page import
that could not be cancelled, a written summary destroyed by a dropped
connection.

None of that was a coding mistake; it was a modelling mistake. Each flow is a
**finite state machine**, and the app now says so out loud.

`src/domain/machine.ts` is the whole runtime (~100 lines):

```ts
type Machine<S, E> = {
  id: string;
  title: string;
  initial: S;
  accepts: { [K in S['status']]: readonly E['type'][] };   // legal events per state
  reduce: (state: S, event: E) => S;                       // pure
};
```

- `reduce` is pure. No `Date.now()`, no `fetch`, no database. Effects live in the
  screen's `useEffect`, keyed on the state they land in.
- `accepts` is enforced at runtime. An illegal event throws
  `IllegalTransitionError` naming the machine, the state and the legal events.
  The React binding (`src/state/useMachine.ts`) downgrades that to a single
  `console.warn` so the UI never crashes, but a developer or agent still sees
  exactly which event was wrong.
- `MACHINES` (`src/domain/machines/index.ts`) is the single registry. The
  `/machines` screen, `npm run machines` and this document all read from it, so
  documentation cannot drift from behaviour.

## Inventory

| # | Machine | File | States | The implicit thing it replaced |
|---|---------|------|--------|-------------------------------|
| 1 | `library` | `machines/library.ts` | booting → ready \| empty \| failed | `loading` + `error` + `books.length === 0` racing on first paint |
| 2 | `ingest` | `machines/ingest.ts` | idle → picking → extracting → segmenting → enriching → ready, plus failed / cancelled | one `uploading` boolean shared by two screens; no cancel, no retry, no stage |
| 3 | `session` | `machines/session.ts` | primer → reading → checkpoint → quiz → summary → complete | scroll position + three components' local state deciding "where was I?" |
| 4 | `quiz` | `machines/quiz.ts` | asking → revealed → … → finished | `currentQuestion`, `selected`, `showAnswer`, `score` that could disagree |
| 5 | `review` | `machines/review.ts` | loading → empty \| prompting ↔ revealed → finished | `cards`, `index`, `showBack`: grading the last card could show "done" and a back face at once |
| 6 | `grading` | `machines/grading.ts` | drafting → submitting → graded \| queued \| failed | a spinner in a component; an offline learner lost the text they wrote |
| 7 | `sync` | `machines/sync.ts` | local_only → idle → syncing → synced \| offline \| error | "saved to cloud" printed regardless of whether Turso was configured |

## The three experiences, one decision at a time

### 1. `library` — the shelf

**States:** `booting`, `ready`, `empty`, `failed`.

`empty` is a state, not `books.length === 0`. That is the difference between a
skeleton and a flash of "Nothing on the shelf yet" for a learner who owns three
books. `failed` carries the message, so the recovery action sits with the error
instead of somewhere else on screen.

- *UX* — IxDF *visibility of system status*: the first screen has exactly one
  truthful state at any moment.
- *DX* — one `switch (state.status)` renders the shelf; no `!loading && !error` puzzles.
- *AX* — an agent adding a new empty case edits `accepts` and gets a compile error anywhere it forgot to handle it.

### 2. `ingest` — a 400-page book

**States:** `idle`, `picking`, `extracting` (with `progress`), `segmenting`
(with `wordCount`), `enriching` (with `done/total`), `ready`, `failed`
(with `stage`, `source`, `retryable`), `cancelled`.

The original design had one `uploading` flag. That flag cannot answer the three
questions a learner actually asks: *what is it doing*, *how long*, *can I stop
it*. The machine carries progress per stage, keeps the `source` through failure
so `RETRY` resumes the same file, and accepts `CANCEL` from every working state.

- *UX* — IxDF *user control and freedom*: cancel exists, and cancellation is a
  named state rather than a silent reset. Doherty threshold: progress is shown
  per stage, so long work never looks frozen.
- *DX* — failure keeps `stage`, so the UI says "could not extract" instead of "import failed".
- *AX* — `ingestLabel(state)` lives beside the machine, so copy and states cannot drift.

### 3. `session` — a reading session

**States:** `primer`, `reading`, `checkpoint`, `quiz`, `summary`, `complete`.

`stage` is a single string, persisted on every transition. Reopening the app
lands on the exact stage, with `resumeSession(stage, segmentIndex)` rebuilding
the state — no event replay, no scroll listener.

This machine deliberately does **not** own quiz items or summary text. Those
belong to `quiz` and `grading`. One machine per concurrent concern is the rule
that keeps them each small enough to reason about.

- *UX* — Apple HIG *predictability*: each stage has one primary action. IxDF
  *match between system and real world*: the stages are named the way a lesson
  is taught (prime, read, check, recall, summarise).
- *DX* — `SESSION_ORDER` drives both the progress bar and the resume logic.
- *AX* — the whole session is one 6-value enum in the database (`progress.stage`).

### 4. `quiz` — one item at a time

**States:** `asking`, `revealed`, `finished`.

"Answer shown" is a state, not a boolean next to an index. That kills the
`showAnswer === true && currentQuestion === undefined` class of crash, and it
makes scoring a fold over `answers` instead of a mutable counter.

Keyboard: `1–4` select, `Enter` advances. On web the learner never needs the
mouse, which is the Notion/Ramp bar for a browser app.

- *UX* — Laws of UX *choice overload*: exactly one live decision per screen.
  Hick's law: four options, numbered, stable positions.
- *DX* — `startQuiz(items)` is the only constructor; tests drive it with plain arrays.
- *AX* — `SELECT` validates the option index inside `reduce`, so an out-of-range
  click is a no-op rather than corrupt state.

### 5. `review` — spaced repetition

**States:** `loading`, `empty`, `prompting`, `revealed`, `finished`.

Grading twice, or grading after the last card, is structurally impossible:
`GRADE` is only accepted from `revealed`, and `finished` accepts nothing but
`RELOAD`. Scheduling is SM-2 in `domain/srs.ts` — pure, deterministic, tested.

- *UX* — IxDF *error prevention*: the four grade buttons cannot be pressed twice.
  `describeInterval` turns `dueAt` into "tomorrow", because raw timestamps are
  not a plan.
- *DX* — the SM-2 maths is testable without React or a database.
- *AX* — the queue is just `Card[]`; swapping the scheduler changes one file.

### 6. `grading` — the written summary

**States:** `drafting`, `submitting`, `graded`, `queued`, `failed`.

`queued` is the state the first draft did not have. Offline, the learner's two
sentences are saved locally and can be graded later — writing is never destroyed
by a network that is not there. `canSubmit` gates the button at 12–120 words: a
real claim, short enough to finish.

Grading returns a `GradeResult` with **verbatim evidence sentences** from the
segment, so the score is checkable against the text. The rule-based grader and a
future model grader implement the same contract.

- *UX* — IxDF *help users recognise, diagnose, recover from errors*: feedback
  names what is missing ("the core claim is missing", "add a reason").
- *DX* — one `GradeResult` type; the rubric grader and the model grader are
  interchangeable.
- *AX* — `validatePayload` and the grading contract are the only two places a
  model's output is trusted.

### 7. `sync` — local first, Turso optional

**States:** `local_only`, `idle`, `syncing`, `synced`, `offline`, `error`.

Turso is optional in this build, so `local_only` is a first-class state with a
reason attached. The first draft printed "synced" whether or not anything had
been synced — the most expensive kind of UI lie, because it teaches the learner
not to trust the app.

- *UX* — Apple HIG *feedback*: the label always says what is actually true
  ("Saved on this device" / "Offline — saved on this device").
- *DX* — `syncLabel(state)` is next to the machine.
- *AX* — adding a push/pull step is a state plus an event, not a new boolean.

## Patterns worth naming

- **Guarded transitions** (patterns.dev). The reducer validates, then acts.
- **Single source of truth** — the store record, not the component, holds `stage`.
- **State, not booleans** — every flag pair that could disagree became a status
  union. If two booleans can both be true, the model is wrong.
- **Strangler for effects** — pure `reduce`, effectful `useEffect` keyed on
  status. The state machine never owns I/O.
- **Progressive disclosure** — primer → reading → checkpoint → quiz → summary,
  one screen at a time (growth.design: reduce the steps a learner must hold in
  working memory before the reward).

## Checking it

```bash
npm run machines   # the inventory above, straight from the registry
npm test           # 36 assertions: guards, illegal events, happy paths, SM-2, segmentation
npm run typecheck
```

`tests/machines.test.ts` also asserts that every machine declares `accepts` for
every state and that no machine is unreachable — the two ways a hand-written
machine rots.
