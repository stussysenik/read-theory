# Journal

Append-only. Why, not what — the what lives in the diff. A changed mind is a
new entry marking the old one superseded.

## 2026-11-16 — full redesign on the constrained-todo system

- Owner asked for the whole app redesigned on the "constrained-todo
  stussysenik" system, with a mock first and the design applied after.
- Identified the reference as the private repo `stussysenik/constrained-todo`;
  read `docs/design-system.md` and `packages/design/src/tokens.ts` through
  `gh api`. An earlier guess at the system used cards — discarded: the real
  system forbids cards, uses hairlines and space, and makes 56pt numerals the
  hero.
- Built `docs/mocks/2026-11-16-constrained/` first: `mock.html` (11 screens,
  light/dark switch, keyboard cycling), `shot-overview.png`, `shot-library.png`,
  `shot-dark-review.png`, `design.md`. Verified in Chrome: all screens render,
  zero `.card` nodes, console clean.
- Applied the mock to production in four slices: tokens and primitives; shelf;
  reader; review, machines and overlays. Every slice ended with `tsc --noEmit`
  green. Kept the object-form `space`/`radius` aliases because screens still use
  them; removed the unused `MEASURE` and `shadow`.
- Deliberate trade: dark is selected from the system appearance once at launch
  (`Appearance.getColorScheme()`); no live in-app switch. A live switch needs
  every screen's static StyleSheet colours to become dynamic — a separate
  feature, not a design-token change. Recorded as an open question in the mock.
- Verified by running the actual web app on port 8082: library, reader primer,
  reader text and review screens screenshotted and matched against the mock;
  Chrome console clean. `npm run check` green: typecheck clean, 39/39 tests pass.
- Undo: revert this commit; the mock deletes on its own folder.

## 2026-11-16 — production config follows the design

- `app.json` still forced `userInterfaceStyle: light` and the old paper hex on
  the Android adaptive icon. Changed to `automatic` and `#fcfcfc`, otherwise
  the token-level dark appearance could never reach a native device.
- Evidence: `npm run check` exit 0, 39/39 tests; `npx expo config --type public`
  prints `userInterfaceStyle: 'automatic'` and `backgroundColor: '#fcfcfc'`.
## 2026-11-27 — portfolio README

- Restructured the README as a portfolio showcase around the seven state machines; kept the full npm run and check block.
- Evidence: `docs/mocks/2026-11-16-constrained/shot-library.png` captured from the running app on :8082, plus package.json scripts.
