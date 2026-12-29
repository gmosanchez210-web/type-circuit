# HANDOFF

`schemaVersion`: **1** for content and replays (`SCHEMA_VERSION` in `src/content/schema.ts`). Save data is separate, currently **2** (`src/ui/save.ts`).

## Milestones
| | Status |
|---|---|
| M0 Scaffold, rules, schemas | Done |
| M1 Seed content: 40 cards, 11 keywords, 2 types plus a wildcard, 2 gyms, 2 leaders | Done |
| M2 Engine and 20 effect ops | Done |
| M3 Leader AI (3 difficulties) and replays | Done |
| M4 Importer, content check, generated art | Done |
| M5 Screens | Done |
| M6 Verification and docs | Done |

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

### Placeholder slots still to fill (42)
Leaders: `art:leader:1`, `art:leader:2`

Cards: `art:card:crocklet`, `art:card:glazehog`, `art:card:kilnarch`, `art:card:wickit`, `art:card:taperwolf`, `art:card:brickmole`, `art:card:masonback`, `art:card:flintern`, `art:card:smeltoad`, `art:card:bellowyrm`, `art:card:puddlink`, `art:card:reedlynx`, `art:card:marshmonarch`, `art:card:dewbit`, `art:card:fogstag`, `art:card:siltcrab`, `art:card:bogbastion`, `art:card:heronet`, `art:card:newtide`, `art:card:loch-baron`, `art:card:packmoth`, `art:card:satchelope`, `art:card:caravantler`, `art:card:gearling`, `art:card:field-poultice`, `art:card:bitter-tonic`, `art:card:seek-whistle`, `art:card:route-map`, `art:card:ash-scoop`, `art:card:loose-change`, `art:card:quartermaster-odile`, `art:card:courier-tam`, `art:card:medic-bram`, `art:card:bookkeeper-vance`, `art:card:slag-yard`, `art:card:still-basin`, `art:card:ballast-vest`, `art:card:whetted-clasp`, `art:card:kiln-energy`, `art:card:tarn-energy`

Already mapped to generated SVG: `art:splash:title` and `art:tile:1` to `art:tile:23`.

## Ops: implemented vs manual
"Importer" says whether `import-tcg.mjs` can produce the op from card text.

| Op | Keyword | Engine | Seed cards | Importer |
|---|---|---|---|---|
| `attachFromDiscard` | Salvage | Implemented | 3 | typed or any Energy; not "Basic Energy" only |
| `benchSnipe` | Skip Shot | Implemented | 2 | yes |
| `coinFlip` | Gamble | Implemented | 5 | yes |
| `cureStatuses` | Mend | Implemented | 2 | yes |
| `damage` |  | Implemented | 2 | "does N more damage" on a coin flip, recoil |
| `damagePerEnergy` | Stoke | Implemented | 1 | yes |
| `discardEnergy` | Vent | Implemented | 3 | yes |
| `draw` | Scout | Implemented | 7 | yes |
| `flipUntilTails` | Gamble | Implemented | 1 | yes |
| `heal` | Mend | Implemented | 3 | yes |
| `inflictStatus` | Afflict | Implemented | 5 | yes |
| `noWeakness` | Instinct | Implemented | 2 | yes |
| `oncePerTurnAbility` | Instinct | Implemented | 2 | yes, if the inner text maps |
| `passiveAbility` | Instinct | Implemented | 2 | flat damage reduction only |
| `prizeValue` | Bounty | Implemented | 1 | "takes N prizes" rule sets the card field |
| `retreatLock` | Anchor | Implemented | 1 | yes |
| `searchDeck` | Scout | Implemented | 3 | basics, creatures, basic Energy |
| `stadium` |  | Implemented | 2 | no: always manual |
| `tool` |  | Implemented | 2 | extra HP, extra attack damage |
| `triggeredAbility` | Instinct | Implemented | 1 | no: source wording is optional ("you may") |
| `manual` | | **Blocks play** | 0 | Anything not recognised |

A card with `manual`, an unknown op, bad params, or text without effect data cannot be played. The attempt shows a "needs review" toast and adds a log line saying why. `damage` has no keyword because it is plain damage.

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
- Gym 2 opens after the gym 1 seal. Edit `requires` in `content/gyms.json`.
- If both sides win at once, the side meeting more win conditions wins; otherwise it is a draw and counts as neither a win nor a loss.

## Next steps for the art and content pass
1. TODO(M7): Card art for the 40 slots and 2 leader portraits, added through the manifest. The generated portraits do not match the leaders' map sprites (tiles 14 and 15).
2. TODO(M7): Extend `types.json` to the full type list, then run a real import and work through the report.
3. TODO(M7): Ops the importer most needs: "if tails, this attack does nothing", optional "you may" triggers, basic-only `attachFromDiscard`, stadium text, switching the active creature.
4. TODO(M8): Gyms 3 to 8. Each needs a gym, a leader deck and a dialogue entry; the doors are already on the map.
5. TODO(M8): More than one saved deck, a card shop, and booster rates per set.
6. TODO(M8): Sound. There is none yet.
