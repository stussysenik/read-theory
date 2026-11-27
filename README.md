# Read Theory

Seven app flows are finite state machines instead of piles of booleans.

**Reviewed 2026-11-27** · 2026-11-16 → 2026-11-16 · 4 commits

- **What it is** — An Expo reading-comprehension trainer that segments public-domain books into primer, checkpoint and quiz lessons.
- **Focus** — Making illegal states unrepresentable across ingest, session, quiz, review, grading and sync.
- **Learning outcome** — Run a read → quiz → spaced-review loop offline on device or in the browser with three seeded books.
- **Innovation** — The sync machine ships states, labels and tests but no scheduler; it reports `local_only` until a driver exists, because a badge that lies is worse than none.
- **Build** — one-day build, 4 commits

## Screenshots / evidence

![Library screen](docs/mocks/2026-11-16-constrained/shot-library.png)
Library view captured from the running web app on port 8082 after the constrained redesign.

## Run

```bash
npm install
npm run web        # localhost:8082, or whatever port Expo picks
npm run ios        # or: npm run android
npm test           # 39 domain + ingest assertions, no test framework
npm run typecheck  # tsc --noEmit
npm run check      # both
npm run machines   # print every state machine and its legal events
```

## Details

- `reduce` never performs I/O; effects live in the screen keyed on the state they land in.
- The in-app `/machines` screen and `npm run machines` both read one registry, so docs cannot drift from behaviour.
- Native uses Drizzle + expo-sqlite; web uses the same `Store` interface over localStorage tables to avoid WASM and cross-origin-isolation headers.
