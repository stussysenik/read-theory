# Developer board

Roles: `README.md` = what · this file = active work and task ledger ·
`JOURNAL.md` = why · `AGENTS.md` = by what rules · `docs/state-machines.md` =
machine reference.

## Active

- Design system: constrained-todo primitives (ink on paper, hairlines, 56pt
  numerals, 560pt column, light/dark neutrals). Source of truth:
  `docs/mocks/2026-11-16-constrained/design.md`.
- Live in-app appearance switch is not built. System appearance is read at
  launch; switching needs a dynamic-colour pass across every screen.
- Mock undo = delete `docs/mocks/2026-11-16-constrained/`.

## Tasks

- 2026-11-16 — mock on the real constrained-todo tokens, 11 screens, two
  appearances. [x] Evidence: `shot-overview.png`, `shot-dark-review.png`,
  Chrome console clean.
- 2026-11-16 — tokens and primitives rewritten on scales; no cards, no shadows.
  [x] Evidence: `npm run typecheck` exit 0.
- 2026-11-16 — library: two numerals, hairline import row, book rows.
  [x] Evidence: `read-theory-library.png` compared with mock.
- 2026-11-16 — reader: hairline sections, 560pt prose, ink/quasi-ink feedback,
  underline inputs, lowercase chrome. [x] Evidence: `read-theory-reader.png`
  and `read-theory-reading.png`.
- 2026-11-16 — review, machines, definition sheet: quiet grade buttons,
  outlined tags, bordered sheet. [x] Evidence: `read-theory-review.png`.
- 2026-11-16 — full gate. [x] Evidence: `npm run check` exit 0, 39 pass, 0 fail;
  running app on :8082 with clean Chrome console.
