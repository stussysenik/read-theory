# read theory — full app, drawn on constrained-todo

Companion to `mock.html`, `shot-overview.png`, `shot-library.png` and
`shot-dark-review.png`. Throwaway. Nothing production imports it.

## Source

`github.com/stussysenik/constrained-todo` (private; read 2026-11-16 through
`gh api`). Its `docs/design-system.md` and `packages/design/src/tokens.ts` are
the authority, not memory and not a guess. The first draft of this mock used
cards; that draft was overwritten — the real system forbids cards.

## The system

- Scandinavian, editorial, monochrome. Ink on paper. No gradients, no shadows,
  no rounding for its own sake.
- Separation comes from space and hairlines, never cards.
- Numbers are the hero: 56pt tabular numeral with a quiet lowercase label.
- Spacing is 11 steps on a 4pt grid with a 2pt half-step.
- Type is 8 sizes, micro 11 → numeral 56, Helvetica lineage, tracking tightens
  as size grows.
- Radii are small: 2/4/8. Layout is 560pt reading column, 24pt gutter, 52pt
  header, 44pt control, 60pt row, 2pt focus ring.
- Twelve neutral steps per appearance, semantic roles only. Accent and critical
  default to ink; dark is true black, not charcoal.
- Calm lowercase writing. No exclamation marks, no celebration, no nagging.

## Applied to this app

| Existing | New |
| --- | --- |
| warm paper `#F7F6F3`, green accent | ink on `#fcfcfc`; dark on `#000` |
| Georgia serif reading | Helvetica lineage across the whole app |
| rounded cards with shadows | hairline rows and space |
| four stat cards on the shelf | two 56pt numerals: segments read, due today |
| coloured quiz feedback | inverse fill for answer, strike-through for wrong |
| coloured grade buttons | four quiet buttons with the interval underneath |
| `Button` with five props | solid / outline / quiet, 44pt, five interaction states |

## Screen inventory — 11

| Group | Screens |
| --- | --- |
| shelf | library |
| reader | primer · reading · checkpoint · quiz · summary · complete |
| review | grade · empty |
| system | definition sheet · state machines |

`shot-overview.png` shows all eleven in one image. Arrow keys cycle them in
`mock.html`; the left rail jumps directly; `d` switches appearance.

## What the mock decided

1. **Library** opens with two numerals, not four stat cards. The import action
   is one hairline row. Each book is a 60pt row with a 2pt progress rule.
2. **Reader** keeps the stage machine but drops every panel. Guiding question,
   cloze and grade result are rows under hairlines. The text stays in a 560pt
   column with 27px leading and no container.
3. **Quiz and checkpoint** state correctness with ink and type: solid inverse
   for the answer, a strike for the wrong choice. Tier is a small outlined tag.
4. **Review** shows four grade verbs with the next interval under each. No red
   or green; the schedule is the information.
5. **Empty** is a statement, one glyph, one verb. No apology, no illustration.

## Verification

- 11 screens activate; each fills its inspector note.
- Zero `.card` nodes anywhere in the mock — the system rule holds in markup.
- Chrome console clean: no messages, no issues.
- Both appearances render from the same tokens through the header switch.

## Open for owner

- Does the 56pt numeral belong on every reader stage, or only Library,
  Complete and Review?
- Keep the dark appearance in the app, or ship light only?
- Is the definition sheet needed on native, or is a system dictionary enough?

Undo: delete `docs/mocks/2026-11-16-constrained/`.
