# Type Circuit: standing rules

Read this first. These rules outlive any conversation or context compaction.

## 1. IP firewall (never break)
- Everything is original. **No third-party franchise names, creature names, art, card text, music,
  fonts or frame art anywhere in this repo**, including comments, tests, fixtures and commits.
- The only sanctioned exceptions are *format vocabulary*, not content:
  - the literal `kind: "pokemon"` required by the internal card format. It is spelled once in
    `src/content/schema.ts` (`CREATURE_KIND`), appears as data in card JSON, and in the importer;
  - `scripts/import-tcg*`, which must recognise the words of the input format.
  `npm run validate:content` fails if it appears anywhere else.
- Every name, card text, gym, type and dialogue line lives only in `content/*.json`.
  Code never hardcodes a species, type or card name. Types come from `content/types.json`.
- Art is referenced only by key (`art:card:<slug>`, `art:leader:<n>`, `art:tile:<n>`,
  `art:splash:title`) and resolved through `public/art/manifest.json`. A missing key gives a
  deterministic generated SVG placeholder with the key printed on it. Swapping art = editing the
  manifest, nothing else.
- No asset ships except generated SVG. No CDN fonts, no external images, no runtime network.
- The card frame is drawn from scratch in SVG/CSS.

## 2. Engine
- `src/engine` is pure TypeScript: **no DOM, no network, no React, no clock, no Math.random**.
- State is immutable from the outside: `applyAction(ctx, state, action)` returns a new state.
- All randomness comes from the seeded RNG held in the state.
- Every effect op is one file in `src/engine/effects/` = `{ name, params (zod), apply }` plus a
  sibling `<op>.test.ts`. Register it in `effects/index.ts`.
- Unknown op => the play is blocked with `needs-review` and logged. Never silently no-op.
- Prize count comes from card data (`prizeValue`), never from code.

## 3. Importer
- `scripts/import-tcg.mjs` never guesses. Unrecognised text becomes
  `{ op: "manual", text, source }` and is listed in the report.

- Seed card text is generated from effects (`scripts/card-text.ts`). Never write one without the other.
- `npm run audit:seed` must report zero wrong mappings.

- `src/economy` follows the engine's rules: pure, seeded, no DOM. Every price, odd and payout comes from
  `content/economy.json`.

## 4. Process
- Work milestone by milestone. One git commit per milestone. **Update HANDOFF.md every milestone.**
- Done means `npm run check` passes (tsc + vitest + validate:content + build).
- Anything unfinished goes in HANDOFF.md as `TODO(M#)`.
