# HANDOFF

`schemaVersion`: **1** for content and replays (`SCHEMA_VERSION` in `src/content/schema.ts`). Save data is separate, currently **3** (`src/ui/save.ts`).

## Milestones
| | Status |
|---|---|
| M0 Scaffold, rules, schemas | Done |
| M1 First seed set: 40 cards, 2 gyms | Done |
| M2 Engine and 20 effect ops | Done |
| M3 Leader AI (3 difficulties) and replays | Done |
| M4 Importer, content check, generated art | Done |
| M5 Screens | Done |
| M6 Verification and docs | Done |
| M7 Content pass: 160 cards in 4 sets, 8 types plus a wildcard, 25 ops, 20 keywords, 8 gyms, 24 leader decks, rival arc, seed import audit | Done |

## Repo map
| Path | What is there |
|---|---|
| `content/*.json` | Every name, text, type, gym, deck, map and dialogue line |
| `content/schema/` | JSON Schemas generated from `src/content/schema.ts` (zod). Never edit by hand |
| `src/engine/` | Pure rules engine. `game.ts` actions and legality, `steps.ts` turn flow, `queries.ts` stats and damage, `review.ts` blocks unknown cards, `ai.ts`, `replay.ts` |
| `src/engine/effects/` | One file and one test per op, registered in `index.ts` |
| `src/art/` | Art key resolver and the placeholder generator |
| `src/ui/` | React screens. `kit.tsx` has the card frame and shared parts, `font.ts` the two bitmap fonts |
| `scripts/` | Importer, content check, replay tools, generators |
| `public/art/` | `manifest.json`, tiles and splash |
| `examples/` | A recorded duel and a sample import file |

## Art keys
Cards, leaders, tiles and the splash only ever name a key. `src/art/resolve.ts` looks it up in `public/art/manifest.json`:

1. Key present: use that file, a path relative to `public/`, e.g. `"art:card:crocklet": "art/cards/crocklet.svg"`.
2. Key missing, or the value is a remote URL: draw a deterministic SVG placeholder with the key printed on it.

Ratios: card 63:88 (full card; the frame draws on top, so keep the top and bottom 14 of 88 units calm), leader 1:1, tile 1:1 (16x16), splash 16:9.
The manifest is bundled at build time, so nothing is fetched at runtime. Dev hot-reloads it; a deployed site needs a rebuild.
`artUrl` on imported cards only records the source. The game never loads it.

### Placeholder slots still to fill (169)
Leaders: `art:leader:1` to `art:leader:8`. Rival: `art:leader:9`

Cards: one `art:card:<id>` for each of the 160 ids in `content/cards.json`. List them with `node -p "require('./content/cards.json').map(c=>c.artKey).join('\n')"`.

Already mapped to generated SVG: `art:splash:title` and `art:tile:1` to `art:tile:36`.

## Ops: implemented vs manual
"Importer" says whether `import-tcg.mjs` can produce the op from card text.

| Op | Keyword | Engine | Seed cards | Importer |
|---|---|---|---|---|
| `attachFromDiscard` | Salvage | Implemented | 7 | onto the creature itself. Not from a trainer |
| `benchSnipe` | Skip Shot | Implemented | 9 | yes |
| `coinFlip` | Gamble | Implemented | 19 | one flip, or N coins for damage. Not N coins for other effects |
| `cureStatuses` | Mend | Implemented | 2 | yes |
| `damage` |  | Implemented | 15 | "N more damage" on a flip, recoil. Not direct damage from abilities |
| `damagePerCounter` | Grudge | Implemented | 9 | yes |
| `damagePerEnergy` | Stoke | Implemented | 4 | yes |
| `discardEnergy` | Vent | Implemented | 10 | yes |
| `draw` | Scout | Implemented | 17 | yes |
| `failAttack` | Whiff | Implemented | 5 | yes |
| `flipUntilTails` | Gamble | Implemented | 3 | yes |
| `gust` | Summons | Implemented | 9 | yes |
| `heal` | Mend | Implemented | 9 | yes |
| `inflictStatus` | Afflict | Implemented | 20 | yes |
| `noWeakness` | Aura | Implemented | 3 | yes |
| `oncePerTurnAbility` | Routine | Implemented | 7 | yes, if the inner text maps |
| `passiveAbility` | Aura | Implemented | 7 | flat damage reduction on itself only |
| `prizeValue` | Bounty | Implemented | 2 | **no** for "1 more Prize card". The "takes N Prize cards" rule does set the card field |
| `retreatLock` | Anchor | Implemented | 9 | yes |
| `searchDeck` | Scout | Implemented | 10 | basics, creatures, basic Energy. Not Stage 1, Item or Tool searches |
| `shield` | Brace | Implemented | 10 | attacks. Not trainers |
| `stadium` | Grounds | Implemented | 7 | **no** |
| `switchSelf` | Sidestep | Implemented | 8 | yes |
| `tool` | Kit | Implemented | 4 | extra HP, extra attack damage. Not retreat or damage reduction |
| `triggeredAbility` | Reflex | Implemented | 6 | **no** |
| `manual` | | **Blocks play** | 0 | Anything not recognised |

A card with `manual`, an unknown op, bad params, or text without effect data cannot be played. The attempt shows a "needs review" toast and adds a log line saying why. `damage` has no keyword because it is plain damage.

Measured with `npm run audit:seed`, which prints every seed card in the importer's input format, imports it and compares the effects. Results are in `seed-import-report.md`: 146 of 175 texts map, 29 fall to manual, none map wrongly. Fully manual keywords: Grounds, Reflex, Bounty.

## Importing cards
```
npm run import -- cards.json --types types-map.json
```
- Writes `content/cards.imported.json` and `import-report.md`. The game loads every `content/cards*.json`.
- **Add the types first.** Cards whose types are not in `content/types.json` are blocked. Add them there, or rename with `--types`, e.g. `{ "SourceName": "my-type" }`. The report lists what is missing.
- Add each imported set id to `content/sets.json` if it should appear in boosters. New cards also have to be in a deck or the starter collection to show up in the editor.
- Clearing a manual card: replace the `manual` effect with real ops, or add an op (new file, new test, one line in `effects/index.ts`).
- `damage` is a number plus optional `damageText` for forms like `20x`. The internal format also adds `trainerType`, `effects`, `rarity`, `setId`, `number` and attack/ability names to the brief's field list, since the rules need them.

## Replay format
```json
{ "schemaVersion": 1, "seed": 1, "deckA": ["60 card ids"], "deckB": ["60 card ids"], "actions": [{ "type": "endTurn" }], "hash": "16 hex digits" }
```
`npm run replay file.json` rebuilds the duel and exits 1 if the hash differs. The hash covers everything except log wording. Changing a card, a rule or RNG order changes hashes: re-record `examples/duel-gym1.json` with `npm run replay:record`. AI choices are recorded as plain actions, so tuning the AI does not break old replays.

## Decisions to confirm
- `kind: "pokemon"` is kept because the brief specifies it. It is a format literal in card JSON, spelled once in code. To rename it, change `CREATURE_KIND`, the importer and the card data.
- Whoever goes first may attack on turn 1, since the brief lists no ban. Set `rules.firstTurnAttack` to `false` in `content/game.json` to change it.
- Halls open in order, 1 to 8. Edit `requires` in `content/gyms.json`.
- Each leader's deck 1 gives the seal. Deck 2 needs deck 1 beaten, deck 3 needs deck 2. AI difficulty belongs to the deck (`leaderDecks.json`).
- If both sides win at once, the side meeting more win conditions wins; otherwise it is a draw and counts as neither a win nor a loss.

## Content rules
- Card text is written from the effects by `scripts/card-text.ts`, and `validate:content` fails if a seed card's text and effects disagree. After changing effects, copy the expected text from the error message.
- Weakness and resistance come from the chart in `types.json` unless a card states its own.
- A hall's rival stands two tiles left of and one below the leader; keep that tile clear.
- Dialogue: `win[0]` is reused alone for later wins, so it must make sense by itself.

### Balance snapshot
Win rate of a normal-level AI playing the unmodified starter deck, 40 duels each. A guide, not a promise about human players.

| Hall | Deck 1 | Deck 2 | Deck 3 |
|---|---|---|---|
| 1 | 93% | 65% | 43% |
| 2 | 90% | 28% | 3% |
| 3 | 73% | 10% | 0% |
| 4 | 75% | 23% | 13% |
| 5 | 60% | 20% | 0% |
| 6 | 55% | 18% | 3% |
| 7 | 55% | 13% | 8% |
| 8 | 38% | 25% | 18% |

## Next steps
1. TODO(M8): Card art for 160 slots, 8 leader portraits and the rival, added through the manifest. Generated portraits do not match the map sprites (tiles 14, 15, 24 to 30).
2. TODO(M8): Teach the importer the manual phrases above, starting with stadiums and "when you play this to evolve" triggers. The second needs an optional ("you may") prompt in the engine first.
3. TODO(M8): Faster collection growth. A win gives 3 cards, which is slow for tuning a deck against third decks.
4. TODO(M9): Duels against the rival. She has a story but no deck.
5. TODO(M9): More than one saved deck, a card shop, and sound.
